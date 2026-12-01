import Database from "better-sqlite3";
import { expect } from "vitest";
import { migrate } from "../src/db/migrate.js";
import { hashPassword } from "../src/db/passwords.js";
import { EMPTY_DOC_CONTENT } from "../src/db/schema.js";
import { AppError } from "../src/middleware/errors.js";

export const MAYA = "user_maya";
export const JORDAN = "user_jordan";
export const SAM = "user_sam";

const USERS = [
  { id: MAYA, email: "maya@example.com", name: "Maya Chen" },
  { id: JORDAN, email: "jordan@example.com", name: "Jordan Lee" },
  { id: SAM, email: "sam@example.com", name: "Sam Okonkwo" },
] as const;

export function createTestDb(): Database.Database {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  migrate(db);

  const passwordHash = hashPassword("workspace24");
  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO users (id, email, name, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  );

  for (const user of USERS) {
    insert.run(user.id, user.email, user.name, passwordHash, now);
  }

  return db;
}

export function paragraphDoc(text: string) {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: text ? [{ type: "text", text }] : [],
      },
    ],
  };
}

export function emptyDoc() {
  return JSON.parse(EMPTY_DOC_CONTENT) as {
    type: string;
    content: unknown[];
  };
}

export function expectAppError(
  fn: () => unknown,
  match: { status: number; code?: string },
): void {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject(match);
    return;
  }
  throw new Error(
    `Expected AppError ${match.status}${match.code ? `/${match.code}` : ""}, but nothing was thrown`,
  );
}
