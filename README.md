# world-postgres: live stream readers get nothing behind a transaction-mode pooler

Compares `@workflow/world-postgres` over a direct connection, PgBouncer in
session mode, and PgBouncer in transaction mode.

You need Docker and Node.js 24 or newer. The setup uses ports 25432, 26432 and
4320–4322 on localhost.

```bash
npm install
npm run up
npm run setup
npm run stream   # world-postgres alone, about 15 s
npm run eve      # a real eve turn with a mock model, about 90 s
npm run down
```

## `npm run stream`

Writes one chunk, opens a `streams.get()` reader, then writes five more chunks
and closes the stream.

| | chunks stored | chunks the live reader got | reader ended |
| --- | --- | --- | --- |
| direct | 6 | 6 | yes |
| session | 6 | 6 | yes |
| transaction | 6 | 1 | no, still waiting after 10 s |

`LISTEN` succeeds, but PgBouncer then returns that server connection to its
pool. Each notification goes to whichever client is using the connection at that
moment. If none is, PgBouncer discards it and logs
`got packet 'A' from server when not linked`. The number logged varies per run;
`npm run eve` logs more of them.

## `npm run eve`

Runs one turn with a 3 second tool call and follows its stream.

| | turn finished | reader saw first line | reader saw turn finish |
| --- | --- | --- | --- |
| direct | 3.6 s | 0.3 s | 3.6 s |
| session | 3.5 s | 0.4 s | 3.6 s |
| transaction | 3.7 s | 60.2 s | 60.2 s |

The reader catches up at 60 seconds because eve ends each stream response then
and the client reconnects, which reads the stored chunks again.

## Versions

`@workflow/world-postgres` 5.9.0, `eve` 1.27.0, PgBouncer 1.24.0 with
`max_prepared_statements = 200`, PostgreSQL 17.
