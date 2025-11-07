import 'dotenv/config';
import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // optional hardening:
  // ssl: { rejectUnauthorized: false },
  // max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000,
});
