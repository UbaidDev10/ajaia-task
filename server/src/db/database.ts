import { DatabaseSync } from "node:sqlite";

/** Sync SQLite handle (Node built-in). No native addon — safe on Railway. */
export type SqliteDatabase = DatabaseSync;

export function openDatabase(filepath: string): SqliteDatabase {
  const db = new DatabaseSync(filepath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  return db;
}
