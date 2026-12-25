// One database per connection mode, so their NOTIFYs and jobs never mix.
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { connections } from './connections.mjs';

const admin = new pg.Client('postgres://world:world@127.0.0.1:25432/world');
await admin.connect();
for (const name of Object.keys(connections)) {
  await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${name}"`);
  const { status } = spawnSync('npx', ['bootstrap'], {
    env: {
      ...process.env,
      WORKFLOW_POSTGRES_URL: `postgres://world:world@127.0.0.1:25432/${name}`,
    },
    stdio: 'inherit',
  });
  if (status) process.exit(status);
}
await admin.end();
