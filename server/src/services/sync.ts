import type { JSONContent } from "@tiptap/core";
import * as Y from "yjs";
import type { SqliteDatabase } from "../db/database.js";
import type { DocumentRow } from "../db/schema.js";
import { bytesToBase64 } from "../lib/base64.js";
import { CONTENT_MAX_BYTES, normalizeDocumentContent } from "../lib/document-content.js";
import {
  canonicalContent,
  contentFromYDoc,
  yDocFromContent,
} from "../lib/ydoc.js";
import { AppError } from "../middleware/errors.js";
import {
  requireDocumentAccess,
  type DocumentAccessRole,
} from "./access.js";

/**
 * Live co-editing over plain HTTP (Yjs CRDT) plus presence heartbeats.
 * Ported from the ajaia-test reference, without version history.
 */

const MAX_WRITE_ATTEMPTS = 5;
/** Collaborator stays visible this long after their last heartbeat. */
export const PRESENCE_WINDOW_MS = 75_000;
const EMPTY_UPDATE_BYTES = 2;

export type Collaborator = { id: string; name: string };

export type SyncInput = {
  update?: Uint8Array;
  stateVector: Uint8Array;
  title?: string;
  revision?: number;
  presence?: boolean;
  leave?: boolean;
};

export type SyncResult = {
  update: string | null;
  revision: number;
  title: string;
  role: DocumentAccessRole;
  collaborators?: Collaborator[];
};

export type EditorOpenPayload = {
  id: string;
  title: string;
  content: unknown;
  role: DocumentAccessRole;
  owner_id: string;
  created_at: string;
  updated_at: string;
  revision: number;
  ydocState: string;
  owner: { id: string; name: string; email: string };
};

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function asBytes(value: Uint8Array | Buffer | null): Uint8Array | null {
  if (value == null) return null;
  return value instanceof Uint8Array ? value : new Uint8Array(value);
}

function parseContent(content: string): JSONContent {
  try {
    return JSON.parse(content) as JSONContent;
  } catch {
    return { type: "doc", content: [{ type: "paragraph" }] };
  }
}

function loadYDoc(row: DocumentRow): Y.Doc {
  const state = asBytes(row.ydoc_state);
  if (state === null) return yDocFromContent(parseContent(row.content));
  const ydoc = new Y.Doc();
  Y.applyUpdate(ydoc, state);
  return ydoc;
}

function normalizeTitle(raw: string): string {
  const title = raw.trim();
  if (!title) {
    throw new AppError(400, "VALIDATION_ERROR", "Title cannot be empty.");
  }
  if (title.length > 200) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Title must be at most 200 characters.",
    );
  }
  return title;
}

function getOwner(
  db: SqliteDatabase,
  ownerId: string,
): { id: string; name: string; email: string } {
  const owner = db
    .prepare(`SELECT id, name, email FROM users WHERE id = ?`)
    .get(ownerId) as { id: string; name: string; email: string } | undefined;
  if (!owner) {
    throw new AppError(500, "INTERNAL", "Document owner is missing.");
  }
  return owner;
}

function applyChange(
  db: SqliteDatabase,
  firstRow: DocumentRow,
  change: { update?: Uint8Array; title?: string },
): { row: DocumentRow; ydoc: Y.Doc } {
  let row = firstRow;

  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
    const ydoc = loadYDoc(row);
    const previousContent = canonicalContent(parseContent(row.content));
    let content = previousContent;

    if (change.update) {
      try {
        Y.applyUpdate(ydoc, change.update);
        content = contentFromYDoc(ydoc);
      } catch {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "That edit couldn't be read. Reload the page and try again.",
        );
      }
      try {
        normalizeDocumentContent(content);
      } catch (err) {
        if (err instanceof AppError) throw err;
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "That edit produced unsupported content and was not saved.",
        );
      }
      if (Buffer.byteLength(JSON.stringify(content), "utf8") > CONTENT_MAX_BYTES) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "This document is too large to save (limit is 1 MB of content).",
        );
      }
    }

    const contentChanged = !sameJson(previousContent, content);
    const titleChanged =
      change.title !== undefined && change.title !== row.title;
    const needsInitialState = row.ydoc_state == null;
    if (!needsInitialState && !change.update && !titleChanged) {
      return { row, ydoc };
    }

    const nextTitle = titleChanged
      ? normalizeTitle(change.title as string)
      : row.title;
    const nextRevision = row.revision + 1;
    const now = new Date().toISOString();
    const nextUpdatedAt =
      contentChanged || titleChanged ? now : row.updated_at;
    const ydocState = Buffer.from(Y.encodeStateAsUpdate(ydoc));
    const contentJson = JSON.stringify(content);

    const saved = db
      .prepare(
        `UPDATE documents
         SET ydoc_state = ?, content = ?, title = ?, revision = ?, updated_at = ?
         WHERE id = ? AND revision = ?`,
      )
      .run(
        ydocState,
        contentJson,
        nextTitle,
        nextRevision,
        nextUpdatedAt,
        row.id,
        row.revision,
      );

    if (saved.changes === 1) {
      return {
        row: {
          ...row,
          ydoc_state: ydocState,
          content: contentJson,
          title: nextTitle,
          revision: nextRevision,
          updated_at: nextUpdatedAt,
        },
        ydoc,
      };
    }

    const fresh = db
      .prepare(
        `SELECT id, owner_id, title, content, ydoc_state, revision, created_at, updated_at
         FROM documents WHERE id = ?`,
      )
      .get(row.id) as DocumentRow | undefined;
    if (!fresh) {
      throw new AppError(404, "NOT_FOUND", "Document not found.");
    }
    row = fresh;
  }

  throw new AppError(
    409,
    "CONFLICT",
    "The document is busy. Your changes will be retried.",
  );
}

function touchPresence(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
): Collaborator[] {
  const now = new Date();
  const nowIso = now.toISOString();
  db.prepare(
    `INSERT INTO document_presence (document_id, user_id, last_seen_at)
     VALUES (?, ?, ?)
     ON CONFLICT(document_id, user_id) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
  ).run(documentId, userId, nowIso);

  const cutoff = new Date(now.getTime() - PRESENCE_WINDOW_MS).toISOString();
  return db
    .prepare(
      `SELECT u.id, u.name
       FROM document_presence p
       INNER JOIN users u ON u.id = p.user_id
       WHERE p.document_id = ?
         AND p.user_id != ?
         AND p.last_seen_at > ?
       ORDER BY u.name COLLATE NOCASE`,
    )
    .all(documentId, userId, cutoff) as Collaborator[];
}

export function syncDocument(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
  input: SyncInput,
): SyncResult {
  const isWrite = input.update !== undefined || input.title !== undefined;
  const access = requireDocumentAccess(db, userId, documentId);

  if (isWrite && access.role === "viewer") {
    throw new AppError(403, "FORBIDDEN", "Viewers cannot edit documents.");
  }

  if (input.leave) {
    db.prepare(
      `DELETE FROM document_presence WHERE document_id = ? AND user_id = ?`,
    ).run(documentId, userId);
    return {
      update: null,
      revision: access.document.revision,
      title: access.document.title,
      role: access.role,
    };
  }

  const collaborators = input.presence
    ? touchPresence(db, userId, documentId)
    : undefined;

  const unchanged =
    !isWrite &&
    access.document.ydoc_state != null &&
    input.revision === access.document.revision;
  if (unchanged) {
    return {
      update: null,
      revision: access.document.revision,
      title: access.document.title,
      role: access.role,
      collaborators,
    };
  }

  const { row, ydoc } = applyChange(db, access.document, {
    update: input.update,
    title: input.title,
  });

  let missing: Uint8Array;
  try {
    missing = Y.encodeStateAsUpdate(ydoc, input.stateVector);
  } catch {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "The sync request couldn't be read. Reload the page and try again.",
    );
  }

  return {
    update: missing.byteLength > EMPTY_UPDATE_BYTES ? bytesToBase64(missing) : null,
    revision: row.revision,
    title: row.title,
    role: access.role,
    collaborators,
  };
}

/** Ensures Yjs state exists and returns everything the editor needs to start. */
export function openDocumentForEditing(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
): EditorOpenPayload {
  const access = requireDocumentAccess(db, userId, documentId);
  const { row, ydoc } = applyChange(db, access.document, {});
  return {
    id: row.id,
    title: row.title,
    content: parseContent(row.content),
    role: access.role,
    owner_id: row.owner_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    revision: row.revision,
    ydocState: bytesToBase64(Y.encodeStateAsUpdate(ydoc)),
    owner: getOwner(db, row.owner_id),
  };
}
