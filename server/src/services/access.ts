import type Database from "better-sqlite3";
import type { DocumentRow, ShareRole } from "../db/schema.js";
import { AppError } from "../middleware/errors.js";

export type DocumentAccessRole = "owner" | ShareRole;

export type DocumentAccess = {
  document: DocumentRow;
  role: DocumentAccessRole;
};

export function getDocumentRow(
  db: Database.Database,
  documentId: string,
): DocumentRow | undefined {
  return db
    .prepare(
      `SELECT id, owner_id, title, content, created_at, updated_at
       FROM documents WHERE id = ?`,
    )
    .get(documentId) as DocumentRow | undefined;
}

/** Returns access for the user, or throws a generic not-found error. */
export function requireDocumentAccess(
  db: Database.Database,
  userId: string,
  documentId: string,
): DocumentAccess {
  const document = getDocumentRow(db, documentId);
  if (!document) {
    throw new AppError(404, "NOT_FOUND", "Document not found.");
  }

  if (document.owner_id === userId) {
    return { document, role: "owner" };
  }

  const share = db
    .prepare(
      `SELECT role FROM document_shares
       WHERE document_id = ? AND user_id = ?`,
    )
    .get(documentId, userId) as { role: ShareRole } | undefined;

  if (!share) {
    throw new AppError(404, "NOT_FOUND", "Document not found.");
  }

  return { document, role: share.role };
}

export function requireOwner(
  db: Database.Database,
  userId: string,
  documentId: string,
): DocumentRow {
  const access = requireDocumentAccess(db, userId, documentId);
  if (access.role !== "owner") {
    throw new AppError(404, "NOT_FOUND", "Document not found.");
  }
  return access.document;
}
