// Starts Ledgerline for verification: migrations, then the API (:3000) and the
// Vite UI (:5173, proxies /api/v1 to :3000). Stays in the foreground; Ctrl+C or
// SIGTERM stops both children it started. Postgres and Redis must already be up
// (docker compose up -d from the repo root).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const backend = path.join(repo, 'backend');
const frontend = path.join(repo, 'frontend');
const node = process.execPath;

// A fresh worktree has no backend/.env (gitignored): fall back to the
// committed dev defaults. Never overrides variables already set.
if (!existsSync(path.join(backend, '.env'))) process.loadEnvFile(path.join(backend, '.env.example'));

const migrate = spawnSync(node, [path.join(backend, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { cwd: backend, stdio: 'inherit' });
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

const children = [
  spawn(node, ['src/index.js'], { cwd: backend, stdio: 'inherit' }),
  spawn(node, ['node_modules/vite/bin/vite.js', '--port', '5173', '--strictPort'], { cwd: frontend, stdio: 'inherit' }),
];

const stop = () => { for (const child of children) child.kill(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const child of children) child.on('exit', (code) => { console.error(`[verify-ledgerline] child exited with ${code}`); stop(); });
