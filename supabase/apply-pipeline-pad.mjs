import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(__dirname, 'pipeline_pad.sql'), 'utf8');
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('DATABASE_URL required');
  process.exit(1);
}
const client = new pg.Client({ connectionString: dbUrl });
await client.connect();
await client.query(sql);
await client.end();
console.log('pipeline_pad.sql applied');