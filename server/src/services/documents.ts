import type Database from "better-sqlite3";
import { createId } from "../db/ids.js";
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

const TITLE_MAX = 200;

export type DocumentListItem = {
  id: string;
  title: string;
  role: DocumentAccessRole;
  created_at: string;
  updated_at: string;
  owner: { id: string; name: string; email: string };
};

export type DocumentDetail = {
  id: string;
  title: string;
  content: unknown;
  role: DocumentAccessRole;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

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

function parseContent(content: string): unknown {
  try {
    return JSON.parse(content) as unknown;
  } catch {
    return { type: "doc", content: [{ type: "paragraph" }] };
  }
}

function getOwner(
  db: Database.Database,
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
  db: Database.Database,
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
  db: Database.Database,
  userId: string,
): { owned: DocumentListItem[]; shared: DocumentListItem[] } {
  const ownedRows = db
    .prepare(
      `SELECT id, owner_id, title, content, created_at, updated_at
       FROM documents
       WHERE owner_id = ?
       ORDER BY updated_at DESC`,
    )
    .all(userId) as DocumentRow[];

  const sharedRows = db
    .prepare(
      `SELECT d.id, d.owner_id, d.title, d.content, d.created_at, d.updated_at, s.role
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
  db: Database.Database,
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
    `INSERT INTO documents (id, owner_id, title, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, title, EMPTY_DOC_CONTENT, now, now);

  return {
    id,
    title,
    content: parseContent(EMPTY_DOC_CONTENT),
    role: "owner",
    owner_id: userId,
    created_at: now,
    updated_at: now,
  };
}

export function createDocumentFromImport(
  db: Database.Database,
  userId: string,
  input: { title: string; contentJson: string },
): DocumentDetail {
  const title = normalizeTitle(input.title);
  const now = new Date().toISOString();
  const id = createId("doc");

  db.prepare(
    `INSERT INTO documents (id, owner_id, title, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, title, input.contentJson, now, now);

  return {
    id,
    title,
    content: parseContent(input.contentJson),
    role: "owner",
    owner_id: userId,
    created_at: now,
    updated_at: now,
  };
}

export function getDocument(
  db: Database.Database,
  userId: string,
  documentId: string,
): DocumentDetail {
  const { document, role } = requireDocumentAccess(db, userId, documentId);
  return {
    id: document.id,
    title: document.title,
    content: parseContent(document.content),
    role,
    owner_id: document.owner_id,
    created_at: document.created_at,
    updated_at: document.updated_at,
  };
}

export function renameDocument(
  db: Database.Database,
  userId: string,
  documentId: string,
  titleRaw: unknown,
): DocumentDetail {
  return updateDocument(db, userId, documentId, { title: titleRaw });
}

export function updateDocument(
  db: Database.Database,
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

  db.prepare(
    `UPDATE documents SET title = ?, content = ?, updated_at = ? WHERE id = ?`,
  ).run(nextTitle, nextContent, now, documentId);

  return getDocument(db, userId, documentId);
}

export function deleteDocument(
  db: Database.Database,
  userId: string,
  documentId: string,
): void {
  requireOwner(db, userId, documentId);
  db.prepare(`DELETE FROM documents WHERE id = ?`).run(documentId);
}

export function exportDocumentMarkdown(
  db: Database.Database,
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
