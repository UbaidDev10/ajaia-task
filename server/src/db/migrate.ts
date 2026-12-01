import type { SqliteDatabase } from "./database.js";
import { SCHEMA_SQL } from "./schema.js";

export function migrate(db: SqliteDatabase): void {
  db.exec(SCHEMA_SQL);
}
