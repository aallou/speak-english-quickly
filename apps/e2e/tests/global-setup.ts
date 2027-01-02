import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STATE_FILE } from './helpers';

const ROOT = join(import.meta.dirname, '..', '..', '..');

/** Prépare un lot de codes d'activation B1 et un compte admin, avec les scripts du dépôt. */
export default function globalSetup() {
  const csv = join(tmpdir(), `e2e-codes-${Date.now()}.csv`);
  const run = (...args: string[]) =>
    execFileSync('pnpm', args, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  run('codes:create', '--levels', 'B1', '--count', '3', '--name', 'E2E B1', '--out', csv);
  const codes = readFileSync(csv, 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split(',')[0]!);
  rmSync(csv);
  const admin = `e2e-admin-${Date.now()}@exemple.test`;
  run('admin:grant', admin);
  writeFileSync(STATE_FILE, JSON.stringify({ codes, admin }));
}
