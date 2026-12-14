// @ts-check
import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  throw new Error('Mungon DATABASE_URL në .env.local');
}

// sql`SELECT ...` kthen një varg me rreshta.
// Vlerat ${...} dërgohen si parametra → pa SQL injection.
export const sql = neon(process.env.DATABASE_URL);

// Kodi i PostgreSQL kur shkelet një UNIQUE constraint
export const UNIQUE_VIOLATION = '23505';
