// Runs the backend Vitest suite against the separate `ledgerline_test`
// database, never the dev database the running app uses: every suite
// TRUNCATEs its database. Extra args go to vitest (e.g. a file filter).
//
//   node .claude/skills/verify-ledgerline/backend-tests.mjs [vitest args...]
//
// Needs `npm ci` and `npx prisma generate` in backend/ first. Create the
// database once with:
//   docker exec ledgerline-mateto-postgres-1 psql -U ledgerline -c "CREATE DATABASE ledgerline_test"
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');
process.loadEnvFile(path.join(backend, '.env.example'));
process.env.DATABASE_URL = process.env.LEDGERLINE_TEST_DATABASE_URL ?? 'postgresql://ledgerline:ledgerline@localhost:5432/ledgerline_test';
process.env.NODE_ENV = 'test';

const run = (args) => spawnSync(process.execPath, args, { cwd: backend, stdio: 'inherit', env: process.env }).status ?? 1;
const migrate = run(['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
process.exitCode = migrate !== 0 ? migrate : run(['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)]);
