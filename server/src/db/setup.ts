import path from "node:path";
import { env } from "../config/env.js";
import { closeDb, getDb } from "./client.js";
import { migrate } from "./migrate.js";
import { seed } from "./seed.js";

function main() {
  const db = getDb();
  migrate(db);
  seed(db);

  const resolved = path.resolve(env.databasePath);
  console.log(`Database ready at ${resolved}`);
  console.log("Seeded demo accounts: maya@example.com, jordan@example.com, sam@example.com");
  closeDb();
}

main();
