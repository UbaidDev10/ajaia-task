import type Database from "better-sqlite3";
import { verifyPassword } from "../db/passwords.js";
import type { UserRow } from "../db/schema.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/session.js";

function toSessionUser(row: UserRow): SessionUser {
  return { id: row.id, email: row.email, name: row.name };
}

export function findUserByEmail(
  db: Database.Database,
  email: string,
): UserRow | undefined {
  return db
    .prepare(
      `SELECT id, email, name, password_hash, created_at
       FROM users WHERE email = ? COLLATE NOCASE`,
    )
    .get(email.trim()) as UserRow | undefined;
}

export function authenticateUser(
  db: Database.Database,
  email: string,
  password: string,
): SessionUser {
  const user = findUserByEmail(db, email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }
  return toSessionUser(user);
}
