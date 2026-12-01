import path from "node:path";
import { env } from "../config/env.js";
import { closeDb, getDb } from "./client.js";
import { migrate } from "./migrate.js";
import { seed } from "./seed.js";

const db = getDb();
migrate(db);
seed(db);
console.log(`Seed data written to ${path.resolve(env.databasePath)}`);
closeDb();
