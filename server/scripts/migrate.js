// Creates the database (if missing) and applies migrations/*.sql in order.
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config, ROOT } from '../src/config.js';

async function main() {
  const { database, ...conn } = config.db;
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('DB_NAME may only contain letters, digits and _');
  const admin = await mysql.createConnection({ ...conn, multipleStatements: true, charset: 'utf8mb4' });
  await admin.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await admin.query(`USE \`${database}\``);
  await admin.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`);
  const [doneRows] = await admin.query('SELECT name FROM schema_migrations');
  const done = new Set(doneRows.map((r) => r.name));
  const dir = path.join(ROOT, 'migrations');
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    if (done.has(f)) { console.log(`  = ${f} (already applied)`); continue; }
    const sql = await fs.readFile(path.join(dir, f), 'utf8');
    console.log(`  + applying ${f}`);
    await admin.query(sql);
    await admin.query('INSERT INTO schema_migrations (name) VALUES (?)', [f]);
  }
  await admin.end();
  console.log(`Migrations complete for database "${database}".`);
}

main().catch((e) => {
  console.error('Migration failed:', e.message);
  if (e.code === 'ECONNREFUSED') console.error('Is MySQL running? Check DB_HOST / DB_PORT in server/.env');
  if (e.code === 'ER_ACCESS_DENIED_ERROR') console.error('Check DB_USER / DB_PASSWORD in server/.env');
  process.exit(1);
});
