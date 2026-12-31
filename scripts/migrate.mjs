import { readMigrationFiles } from 'drizzle-orm/migrator';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Add a PostgreSQL database to the Repl, then start again.');
  process.exit(1);
}

// Publishing on Replit copies the shape of the development database to the live one before the site starts.
// The same tables may then be there already, so "already exists" is not a problem here. Any other error is.
const THERE_ALREADY = new Set(['42P06', '42P07', '42701', '42710']); // schema, table or index, column, type or constraint

// Uses the same journal table as Drizzle's own migrator.
const pool = new pg.Pool({ connectionString: url, max: 1 });
const db = await pool.connect();
try {
  // Two copies of the site may start at the same moment.
  await db.query('select pg_advisory_lock(727401)');
  await db.query('create schema if not exists drizzle');
  await db.query('create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)');
  const { rows: [last] } = await db.query('select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1');
  for (const m of readMigrationFiles({ migrationsFolder: 'drizzle' })) {
    if (last && Number(last.created_at) >= m.folderMillis) continue;
    let skipped = 0;
    await db.query('begin');
    try {
      for (const statement of m.sql) {
        await db.query('savepoint step');
        try { await db.query(statement); await db.query('release savepoint step'); }
        catch (e) {
          if (!THERE_ALREADY.has(e.code)) throw e;
          await db.query('rollback to savepoint step'); skipped++;
        }
      }
      await db.query('insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)', [m.hash, m.folderMillis]);
      await db.query('commit');
    } catch (e) { await db.query('rollback'); throw e; }
    if (skipped) console.log(`Parts that were there already: ${skipped}`);
  }
} finally { db.release(); await pool.end(); }
console.log('Database is up to date.');
