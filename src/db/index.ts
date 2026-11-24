import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { env } from "../lib/env";
import * as schema from "./schema";

const file = path.resolve(env.databaseUrl);
fs.mkdirSync(path.dirname(file), { recursive: true });

const sqlite = new Database(file);

// WAL keeps reads fast while a single writer commits. busy_timeout avoids
// "database is locked" during concurrent webhook + page requests.
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("busy_timeout = 5000");
sqlite.pragma("synchronous = NORMAL");

export const db = drizzle(sqlite, { schema });
export { sqlite };
export * from "./schema";
