// Installs dependencies in a fresh checkout or worktree: `npm ci` in backend/
// and frontend/, then `prisma generate`. Run from anywhere:
//   node .claude/skills/verify-ledgerline/setup.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const npm = path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
const steps = [
  ['backend', [npm, 'ci', '--no-audit', '--no-fund']],
  ['frontend', [npm, 'ci', '--no-audit', '--no-fund']],
  ['backend', ['node_modules/prisma/build/index.js', 'generate']],
];
for (const [dir, args] of steps) {
  const { status } = spawnSync(process.execPath, args, { cwd: path.join(repo, dir), stdio: 'inherit' });
  if (status !== 0) { console.error(`[setup] ${dir}: ${args.slice(1).join(' ')} failed (${status})`); process.exitCode = status ?? 1; break; }
}
// msw's install rewrites this tracked file with LF endings, so git reports it
// modified with an empty diff. Restore it so setup leaves the tree clean.
spawnSync('git', ['-C', repo, 'checkout', '--', 'frontend/public/mockServiceWorker.js'], { stdio: 'inherit' });
