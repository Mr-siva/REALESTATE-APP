import { execSync } from 'node:child_process';
import path from 'node:path';
import { loadTestEnv } from './load-env';

export default function setup() {
  loadTestEnv();
  // Apply migrations to the TEST database (non-destructive; on a fresh DB this proves
  // the migrations apply from empty). Each test file then truncates its own data.
  execSync('npx prisma migrate deploy', {
    cwd: path.resolve(__dirname, '..'),
    env: process.env,
    stdio: 'pipe',
  });
}
