# Test evidence

Recorded on 2026-12-14 after the V2 implementation and safety remediation.

| Command | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS: 67 tests, 66 passed, 0 failed, 1 intentional Neon integration skip |
| `npm run build` | PASS: Next.js 16.5.1 webpack production build |
| `npm run test:browser` | PASS: Playwright golden reset → fault → inspect → plan → token-authenticated approval → execute → 5/5 verification |

The skipped test requires an external Neon connection and is not used by the
default local runtime. The local SQLite persistence and all provider-world
tests run in the recorded suite.
