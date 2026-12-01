import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";
import { openDatabase, type SqliteDatabase } from "./database.js";

let db: SqliteDatabase | null = null;

export function getDb(): SqliteDatabase {
  if (db) return db;

  const resolved = path.resolve(env.databasePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });

  db = openDatabase(resolved);
  return db;
}

export function closeDb(): void {
  if (!db) return;
  db.close();
  db = null;
}
