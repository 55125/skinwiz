// Boot helper for scripts/start.sh: exits 0 when db:migrate has work to do
// (or the database is new or predates the migrations table), 10 when every
// migration in drizzle/ is already applied. start.sh takes the pre-migration
// backup snapshot only in the first case, so ordinary deploys don't wait on it.
import path from "node:path";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { db } from "./client";

const files = readMigrationFiles({ migrationsFolder: path.join(process.cwd(), "drizzle") });
const hasTable = db.get(sql`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'`) !== undefined;
// Same test drizzle's migrator uses: anything newer than the last applied
// migration's folder timestamp runs.
const last = hasTable
  ? (db.get<{ at: number | null }>(sql`SELECT MAX(created_at) AS at FROM __drizzle_migrations`)?.at ?? null)
  : null;
const pending = last === null ? files.length : files.filter((m) => m.folderMillis > Number(last)).length;
console.log(pending ? `${pending} pending migration(s).` : "No pending migrations.");
process.exit(pending ? 0 : 10);
