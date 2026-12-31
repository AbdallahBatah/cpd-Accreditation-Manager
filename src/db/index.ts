import 'server-only';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const store = globalThis as unknown as { icpdPool?: Pool };

export function db() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');
  store.icpdPool ??= new Pool({ connectionString, max: 5, connectionTimeoutMillis: 8000 });
  return drizzle(store.icpdPool, { schema });
}
