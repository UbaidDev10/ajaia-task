import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { env } from "../config/env.js";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;

  const resolved = path.resolve(env.databasePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });

  db = new Database(resolved);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

export function closeDb(): void {
  if (!db) return;
  db.close();
  db = null;
}
