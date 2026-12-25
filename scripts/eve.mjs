// One eve turn over each connection mode: a 3 s tool call, then a reply, with a
// mock model. The reader attaches while the turn runs and follows eve's 60 s
// stream leases from its cursor, as eve's own client does.
import { spawn } from 'node:child_process';
import { connections } from './connections.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

async function create(base) {
  const response = await fetch(`${base}/eve/v1/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'hello' }),
  });
  return (await response.json()).sessionId;
}

async function turn(base) {
  const start = Date.now();
  const id = await create(base);
  const signal = AbortSignal.timeout(150_000);
  let cursor = 0;
  let first;
  for (;;) {
    const { body } = await fetch(
      `${base}/eve/v1/session/${id}/stream?startIndex=${cursor}`,
      { signal },
    );
    let pending = '';
    for await (const text of body.pipeThrough(new TextDecoderStream())) {
      const lines = (pending + text).split('\n');
      pending = lines.pop();
      for (const line of lines.filter(Boolean)) {
        const record = JSON.parse(line);
        if (record.$eve) continue;
        cursor++;
        first ??= Date.now();
        if (record.facts?.some((fact) => fact.type === 'turn.settled'))
          return {
            'turn finished': seconds(Date.parse(record.at) - start),
            'reader saw first line': seconds(first - start),
            'reader saw turn finish': seconds(Date.now() - start),
          };
      }
    }
  }
}

const rows = await Promise.all(
  Object.entries(connections).map(async ([mode, url], index) => {
    const port = 4320 + index;
    const base = `http://127.0.0.1:${port}`;
    const server = spawn(
      process.execPath,
      ['.output/server/index.mjs'],
      {
        env: {
          ...process.env,
          NODE_ENV: 'production',
          HOST: '127.0.0.1',
          PORT: String(port),
          WORKFLOW_POSTGRES_URL: url,
        },
        stdio: ['ignore', 'ignore', 'inherit'],
      },
    );
    try {
      while (!(await fetch(`${base}/eve/v1/health`).catch(() => null))?.ok)
        await sleep(250);
      // The first turn pays for a cold start.
      await create(base);
      await sleep(10_000);
      return [mode, await turn(base)];
    } catch (error) {
      return [mode, { error: error.message }];
    } finally {
      server.kill();
    }
  }),
);

console.table(Object.fromEntries(rows));
process.exit(0);
