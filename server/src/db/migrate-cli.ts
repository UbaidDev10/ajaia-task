import path from "node:path";
import { env } from "../config/env.js";
import { closeDb, getDb } from "./client.js";
import { migrate } from "./migrate.js";

const db = getDb();
migrate(db);
console.log(`Migrations applied at ${path.resolve(env.databasePath)}`);
closeDb();
