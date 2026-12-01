import { createId } from "../db/ids.js";
import type { SqliteDatabase } from "../db/database.js";
import { EMPTY_DOC_CONTENT, type DocumentRow } from "../db/schema.js";
import { normalizeDocumentContent } from "../lib/document-content.js";
import {
  markdownFilename,
  tipTapToMarkdown,
} from "../lib/export-markdown.js";
import { AppError } from "../middleware/errors.js";
import {
  requireDocumentAccess,
  requireOwner,
  type DocumentAccessRole,
} from "./access.js";
import { openDocumentForEditing, type EditorOpenPayload } from "./sync.js";

const TITLE_MAX = 200;

export type DocumentListItem = {
  id: string;
  title: string;
  role: DocumentAccessRole;
  created_at: string;
  updated_at: string;
  owner: { id: string; name: string; email: string };
};

export type DocumentDetail = EditorOpenPayload;

function normalizeTitle(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "Title must be a string.");
  }
  const title = raw.trim();
  if (!title) {
    throw new AppError(400, "VALIDATION_ERROR", "Title cannot be empty.");
  }
  if (title.length > TITLE_MAX) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `Title must be at most ${TITLE_MAX} characters.`,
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

function toListItem(
  db: SqliteDatabase,
  row: DocumentRow,
  role: DocumentAccessRole,
): DocumentListItem {
  return {
    id: row.id,
    title: row.title,
    role,
    created_at: row.created_at,
    updated_at: row.updated_at,
    owner: getOwner(db, row.owner_id),
  };
}

export function listDocuments(
  db: SqliteDatabase,
  userId: string,
): { owned: DocumentListItem[]; shared: DocumentListItem[] } {
  const ownedRows = db
    .prepare(
      `SELECT id, owner_id, title, content, ydoc_state, revision, created_at, updated_at
       FROM documents
       WHERE owner_id = ?
       ORDER BY updated_at DESC`,
    )
    .all(userId) as DocumentRow[];

  const sharedRows = db
    .prepare(
      `SELECT d.id, d.owner_id, d.title, d.content, d.ydoc_state, d.revision,
              d.created_at, d.updated_at, s.role
       FROM documents d
       INNER JOIN document_shares s ON s.document_id = d.id
       WHERE s.user_id = ?
       ORDER BY d.updated_at DESC`,
    )
    .all(userId) as Array<DocumentRow & { role: "viewer" | "editor" }>;

  return {
    owned: ownedRows.map((row) => toListItem(db, row, "owner")),
    shared: sharedRows.map((row) => toListItem(db, row, row.role)),
  };
}

export function createDocument(
  db: SqliteDatabase,
  userId: string,
  titleRaw?: unknown,
): DocumentDetail {
  const title =
    titleRaw === undefined || titleRaw === null || titleRaw === ""
      ? "Untitled"
      : normalizeTitle(titleRaw);

  const now = new Date().toISOString();
  const id = createId("doc");

  db.prepare(
    `INSERT INTO documents (id, owner_id, title, content, ydoc_state, revision, created_at, updated_at)
     VALUES (?, ?, ?, ?, NULL, 0, ?, ?)`,
  ).run(id, userId, title, EMPTY_DOC_CONTENT, now, now);

  return getDocument(db, userId, id);
}

export function createDocumentFromImport(
  db: SqliteDatabase,
  userId: string,
  input: { title: string; contentJson: string },
): DocumentDetail {
  const title = normalizeTitle(input.title);
  const now = new Date().toISOString();
  const id = createId("doc");

  db.prepare(
    `INSERT INTO documents (id, owner_id, title, content, ydoc_state, revision, created_at, updated_at)
     VALUES (?, ?, ?, ?, NULL, 0, ?, ?)`,
  ).run(id, userId, title, input.contentJson, now, now);

  return getDocument(db, userId, id);
}

export function getDocument(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
): DocumentDetail {
  return openDocumentForEditing(db, userId, documentId);
}

export function renameDocument(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
  titleRaw: unknown,
): DocumentDetail {
  return updateDocument(db, userId, documentId, { title: titleRaw });
}

export function updateDocument(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
  patch: { title?: unknown; content?: unknown },
): DocumentDetail {
  const hasTitle = patch.title !== undefined;
  const hasContent = patch.content !== undefined;

  if (!hasTitle && !hasContent) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Provide a title and/or content to update.",
    );
  }

  const access = requireDocumentAccess(db, userId, documentId);
  if (access.role === "viewer") {
    throw new AppError(403, "FORBIDDEN", "Viewers cannot edit documents.");
  }

  const now = new Date().toISOString();
  const nextTitle = hasTitle
    ? normalizeTitle(patch.title)
    : access.document.title;
  const nextContent = hasContent
    ? normalizeDocumentContent(patch.content)
    : access.document.content;

  // Content edits outside live sync clear Yjs state so the next open rebuilds it.
  if (hasContent) {
    db.prepare(
      `UPDATE documents
       SET title = ?, content = ?, ydoc_state = NULL, revision = revision + 1, updated_at = ?
       WHERE id = ?`,
    ).run(nextTitle, nextContent, now, documentId);
  } else {
    db.prepare(
      `UPDATE documents
       SET title = ?, revision = revision + 1, updated_at = ?
       WHERE id = ?`,
    ).run(nextTitle, now, documentId);
  }

  return getDocument(db, userId, documentId);
}

export function deleteDocument(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
): void {
  requireOwner(db, userId, documentId);
  db.prepare(`DELETE FROM documents WHERE id = ?`).run(documentId);
}

export function exportDocumentMarkdown(
  db: SqliteDatabase,
  userId: string,
  documentId: string,
): { filename: string; markdown: string } {
  const doc = getDocument(db, userId, documentId);
  const body = tipTapToMarkdown(doc.content);
  const markdown = `# ${doc.title}\n\n${body}`.replace(/\n{3,}/g, "\n\n");
  return {
    filename: markdownFilename(doc.title),
    markdown,
  };
}
