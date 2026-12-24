// Applies drizzle/0000_init.sql once. Refuses if the tables already exist.
// Run: node --env-file=.env.local scripts/db-migrate.mjs
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
const have = await sql`select table_name from information_schema.tables where table_schema='public' and table_name in ('cakes','flags')`;
if (have.length) { console.log("tables already exist, nothing done:", have.map((r) => r.table_name)); process.exit(0); }
const stmts = readFileSync(new URL("../drizzle/0000_init.sql", import.meta.url), "utf8").split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
for (const s of stmts) await sql.query(s);
console.log(`applied ${stmts.length} statements`);
