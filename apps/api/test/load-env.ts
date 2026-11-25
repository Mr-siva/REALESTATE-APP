import fs from 'node:fs';
import path from 'node:path';

/** Load apps/api/.env and point everything at the isolated test database. */
export function loadTestEnv() {
  const file = path.resolve(__dirname, '../.env');
  if (fs.existsSync(file)) process.loadEnvFile(file);
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl || !/\/realestate_test(\?|$)/.test(testUrl)) {
    throw new Error('TEST_DATABASE_URL must point at the realestate_test database');
  }
  process.env.DATABASE_URL = testUrl;
  process.env.NODE_ENV = 'test';
  process.env.UPLOAD_DIR = path.resolve(__dirname, '../storage-test');
  process.env.CORS_ORIGINS = 'http://localhost:5173';
}
