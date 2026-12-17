// Runs before `npm run dev`: if an old copy of THIS server (a node process) still holds the port
// from server/.env, stop it, so the new one can start. Other programs on the port are left alone.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let port = Number(process.env.PORT) || 0;
try {
  const env = fs.readFileSync(path.join(root, '.env'), 'utf8');
  const m = env.match(/^\s*PORT\s*=\s*(\d+)/m);
  if (m && !process.env.PORT) port = Number(m[1]);
} catch { /* no .env */ }
if (!port) port = 5000;

const run = (cmd) => { try { return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };

const pids = new Set();
if (process.platform === 'win32') {
  for (const line of run('netstat -ano -p tcp').split(/\r?\n/)) {
    const p = line.trim().split(/\s+/);
    // Proto  Local Address  Foreign Address  State  PID
    if (p.length >= 5 && /LISTENING/i.test(p[3]) && new RegExp(`:${port}$`).test(p[1])) pids.add(p[4]);
  }
} else {
  for (const pid of run(`lsof -ti tcp:${port} -sTCP:LISTEN`).split(/\s+/)) if (pid) pids.add(pid);
}
pids.delete(String(process.pid));

for (const pid of pids) {
  const name = process.platform === 'win32'
    ? run(`tasklist /FI "PID eq ${pid}" /FO CSV /NH`).split(',')[0]?.replace(/"/g, '').trim()
    : run(`ps -p ${pid} -o comm=`).trim();
  if (!/node/i.test(name || '')) {
    console.log(`[dev] Port ${port} is used by "${name || 'another program'}" (PID ${pid}) — not touching it. Change PORT in server/.env if needed.`);
    continue;
  }
  run(process.platform === 'win32' ? `taskkill /PID ${pid} /F` : `kill ${pid}`);
  console.log(`[dev] Stopped an old copy of the server on port ${port} (PID ${pid}).`);
}
