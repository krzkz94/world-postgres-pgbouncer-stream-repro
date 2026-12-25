// A live streams.get() reader over each connection mode, with no eve involved.
import { createWorld } from '@workflow/world-postgres';
import { connections } from './connections.mjs';

const WAIT_MS = 10_000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const rows = {};

for (const [mode, connectionString] of Object.entries(connections)) {
  const world = createWorld({ connectionString });
  const run = `wrun_${crypto.randomUUID()}`;
  const name = `repro-${run}`;

  await world.streams.write(run, name, 'before the reader');
  const reader = (await world.streams.get(run, name)).getReader();
  let received = 0;
  let ended = false;
  const reading = (async () => {
    while (!(await reader.read()).done) received++;
    ended = true;
  })();

  await sleep(1_000);
  for (let i = 0; i < 5; i++) await world.streams.write(run, name, `live ${i}`);
  await world.streams.close(run, name);
  await Promise.race([reading, sleep(WAIT_MS)]);

  const stored = await world.streams.getChunks(run, name);
  rows[mode] = {
    'chunks stored': stored.data.length,
    'chunks the live reader got': received,
    'reader ended': ended ? 'yes' : `no, still waiting after ${WAIT_MS / 1000} s`,
  };
  reading.catch(() => {});
  await world.close();
}

console.table(rows);
