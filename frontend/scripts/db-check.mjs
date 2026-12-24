// Lists tables in the database from DATABASE_URL. Run: node --env-file=.env.local scripts/db-check.mjs
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
const t = await sql`select table_name from information_schema.tables where table_schema='public' order by 1`;
console.log("tables:", t.map((r) => r.table_name));
