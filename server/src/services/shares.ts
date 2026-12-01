import type Database from "better-sqlite3";
import type { ShareRole } from "../db/schema.js";
import { AppError } from "../middleware/errors.js";
import { requireOwner } from "./access.js";

export type ShareEntry = {
  user: { id: string; email: string; name: string };
  role: ShareRole;
  created_at: string;
};

type ShareJoinRow = {
  role: ShareRole;
  created_at: string;
  id: string;
  email: string;
  name: string;
};

function normalizeRole(raw: unknown): ShareRole {
  if (raw !== "viewer" && raw !== "editor") {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Role must be viewer or editor.",
    );
  }
  return raw;
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new AppError(400, "VALIDATION_ERROR", "Email is required.");
  }
  return raw.trim().toLowerCase();
}

function findUserByEmail(db: Database.Database, email: string) {
  return db
    .prepare(
      `SELECT id, email, name FROM users WHERE email = ? COLLATE NOCASE`,
    )
    .get(email) as { id: string; email: string; name: string } | undefined;
}

function toEntry(row: ShareJoinRow): ShareEntry {
  return {
    role: row.role,
    created_at: row.created_at,
    user: { id: row.id, email: row.email, name: row.name },
  };
}

function getShareRow(
  db: Database.Database,
  documentId: string,
  userId: string,
): ShareJoinRow | undefined {
  return db
    .prepare(
      `SELECT s.role, s.created_at, u.id, u.email, u.name
       FROM document_shares s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.document_id = ? AND s.user_id = ?`,
    )
    .get(documentId, userId) as ShareJoinRow | undefined;
}

export function listShares(
  db: Database.Database,
  ownerId: string,
  documentId: string,
): ShareEntry[] {
  requireOwner(db, ownerId, documentId);

  const rows = db
    .prepare(
      `SELECT s.role, s.created_at, u.id, u.email, u.name
       FROM document_shares s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.document_id = ?
       ORDER BY u.name COLLATE NOCASE ASC`,
    )
    .all(documentId) as ShareJoinRow[];

  return rows.map(toEntry);
}

export function addShare(
  db: Database.Database,
  ownerId: string,
  documentId: string,
  input: { email: unknown; role: unknown },
): ShareEntry {
  const document = requireOwner(db, ownerId, documentId);
  const email = normalizeEmail(input.email);
  const role = normalizeRole(input.role);

  const user = findUserByEmail(db, email);
  if (!user) {
    throw new AppError(
      404,
      "USER_NOT_FOUND",
      "No account found with that email.",
    );
  }

  if (user.id === document.owner_id) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "You already own this document.",
    );
  }

  if (getShareRow(db, documentId, user.id)) {
    throw new AppError(
      409,
      "ALREADY_SHARED",
      "This document is already shared with that user.",
    );
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO document_shares (document_id, user_id, role, created_at)
     VALUES (?, ?, ?, ?)`,
  ).run(documentId, user.id, role, now);

  const row = getShareRow(db, documentId, user.id);
  if (!row) {
    throw new AppError(500, "INTERNAL", "Share could not be created.");
  }
  return toEntry(row);
}

export function updateShareRole(
  db: Database.Database,
  ownerId: string,
  documentId: string,
  targetUserId: string,
  roleRaw: unknown,
): ShareEntry {
  requireOwner(db, ownerId, documentId);
  const role = normalizeRole(roleRaw);

  const result = db
    .prepare(
      `UPDATE document_shares
       SET role = ?
       WHERE document_id = ? AND user_id = ?`,
    )
    .run(role, documentId, targetUserId);

  if (result.changes === 0) {
    throw new AppError(404, "NOT_FOUND", "Share not found.");
  }

  const row = getShareRow(db, documentId, targetUserId);
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Share not found.");
  }
  return toEntry(row);
}

export function removeShare(
  db: Database.Database,
  ownerId: string,
  documentId: string,
  targetUserId: string,
): void {
  requireOwner(db, ownerId, documentId);

  const result = db
    .prepare(
      `DELETE FROM document_shares
       WHERE document_id = ? AND user_id = ?`,
    )
    .run(documentId, targetUserId);

  if (result.changes === 0) {
    throw new AppError(404, "NOT_FOUND", "Share not found.");
  }
}
