# Reference analysis

Inspection date: 2026-12-14. Sources were reviewed through public GitHub pages and metadata; no source code was copied.

| Reference | Availability / license | Relevant pattern | Boundary and weakness | Amends use |
|---|---|---|---|---|
| [Temporal](https://github.com/temporalio/temporal) | Public, active, MIT, Go; main branch | durable workflows, replay, retries, history-backed execution | large service/runtime with operational assumptions beyond this repository | checkpoint-before/after operation semantics and explicit replay limitations |
| [Restate](https://github.com/restatedev/restate) | Public, active; GitHub API reports no SPDX license assertion; verify upstream terms before reuse | durable async/await, consistent state, resumable handlers | license metadata requires caution; production runtime is much broader | durable state and failure-boundary concepts only; no code reuse |
| [Dapr](https://github.com/dapr/dapr) | Public, active, Apache-2.0, Go | provider-independent state/workflow interfaces, sidecar boundaries | distributed runtime and deployment surface are out of scope | adapter-independent contracts and explicit provider trust boundaries |
| [Netflix Conductor](https://github.com/Netflix/conductor) | Public archive, Apache-2.0, Java; archived 2023-12-13 | inspectable task records and workflow orchestration | archived maturity path; operational architecture is larger than needed | operation record vocabulary and manual recovery state |
| [stripe-node](https://github.com/stripe/stripe-node) | Public, active, MIT | typed API client boundary, idempotent requests, provider errors | external API/SDK is not a live test dependency here | validate local Stripe adapter against stable contract and never expose secrets |
| [notion-sdk-js](https://github.com/makenotion/notion-sdk-js) | Public, active, MIT | structured page/block access | provider response shape and rate limits vary | keep Notion parsing/normalization isolated |
| [node-slack-sdk](https://github.com/slackapi/node-slack-sdk) | Public, active, MIT | typed messaging/history client | approvals still need domain-level actor/plan binding | Slack remains evidence/approval provider, never the authorization source |
| [graph-engineering](https://github.com/ayaangazali/graph-engineering) | Public, MIT, small active project | DAG decomposition, schema handoffs, replayable goal graph | agent graph is not a transaction compensation graph | explainable dependency graph terminology only |
| [claude-swarm](https://github.com/affaan-m/claude-swarm) | Public, MIT, active | multi-agent orchestration and visualization | human/agent coordination is not trusted provider state | no runtime dependency; confirms why Amends keeps model output outside authorization |
| [ChronoMCP](https://github.com/chronomcp/chronomcp) | Public, MIT, pinned reference commit `10803b54702a1a26805f45d713fc86c37c75484b` | MCP interception, approval-gate, saga, and audit vocabulary | Phase 0 integration was not retained; no source was copied and its output is never trusted for semantic correctness | attribution and boundary only; Amends implements its own outcome contract, reconciliation, and local recovery path |

## Independent improvement matrix

| Reference pattern | Amends improvement | Evidence |
|---|---|---|
| workflow history/checkpoints | persist per-operation status before and after side effects and resume from the last durable checkpoint | `src/domain/durable-saga.ts`, SQLite recovery tests |
| provider state abstraction | canonical desired/observed resources with field-level drift and equivalence rules | `src/domain/reconciliation.ts` |
| workflow DAG | validate dependency cycles and build reverse-order compensation branches with explicit abstention | `src/domain/compensation-planner.ts` |
| SDK idempotency | derive stable keys from run, plan, action, and type; local providers keep idempotent receipts | `src/domain/idempotency.ts`, local provider tests |
| orchestration UI | render actual persisted run snapshots and audit evidence rather than fixed dashboard arrays | `src/app/page.tsx`, route smoke test |
