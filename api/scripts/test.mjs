// Lance les tests de bout en bout sur une base SQLite jetable, puis remet le client Prisma MySQL.
import { execSync } from 'node:child_process';
const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
let code = 0;
try {
  run('node scripts/sqlite-schema.mjs');
  run('npx prisma generate', { PRISMA_SCHEMA: '.test/schema.sqlite.prisma', DATABASE_URL: 'file:./.test/e2e.db' });
  run('npx tsc -p tsconfig.build.json');
  run('node --test test/e2e.test.mjs');
} catch {
  code = 1;
} finally {
  run('npx prisma generate', { DATABASE_URL: process.env.DATABASE_URL ?? 'mysql://u:p@localhost:3306/x' });
  run('npx tsc -p tsconfig.build.json');
}
process.exit(code);
