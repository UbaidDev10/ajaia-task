import type { SqliteDatabase } from "./database.js";
import { SCHEMA_SQL } from "./schema.js";

type ColumnInfo = { name: string };

function columnNames(db: SqliteDatabase, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as ColumnInfo[];
  return new Set(rows.map((row) => row.name));
}

/** Creates tables and backfills columns for older SQLite files. */
export function migrate(db: SqliteDatabase): void {
  db.exec(SCHEMA_SQL);

  const docs = columnNames(db, "documents");
  if (!docs.has("revision")) {
    db.exec(
      `ALTER TABLE documents ADD COLUMN revision INTEGER NOT NULL DEFAULT 0`,
    );
  }
  if (!docs.has("ydoc_state")) {
    db.exec(`ALTER TABLE documents ADD COLUMN ydoc_state BLOB`);
  }
}
