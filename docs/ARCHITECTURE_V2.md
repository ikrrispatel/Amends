# Amends V2 architecture

## Boundaries

The system has five trust zones:

1. **Intent boundary** — deterministic parsing or an optional structured model adapter produces an `IntentContractV1`. Zod rejects unknown fields and unsupported operations.
2. **State boundary** — provider adapters read fresh snapshots and normalize provider-specific representations. The default local world is TEST-only and mutable.
3. **Planning boundary** — reconciliation and graph planning are pure deterministic functions. They never call an LLM and never mutate providers.
4. **Authorization boundary** — a configured reviewer token authenticates the local browser boundary; the actor is derived server-side, and the reviewer approves a plan hash, run code, actor, and expiry. The approval is invalid if the plan changes or the state is stale.
5. **Execution boundary** — only allowlisted adapters receive stable idempotency keys. A durable saga persists `RUNNING` before each effect and `SUCCEEDED` after it, while a run lease prevents concurrent recovery. Fresh rereads decide verification.

## Reconciliation

`reconcileDesiredState` indexes desired and observed resources by `(provider, resourceType, resourceId)`. For every desired resource it emits a missing-resource drift or compares versions and the union of field names. Provider-specific equivalence functions are applied before comparison. It then emits unexpected-resource drifts and evaluates cross-provider consistency rules.

Time complexity is O(D + O + F + R), where D is desired resources, O is observed resources, F is the total compared fields, and R is consistency rules. Space complexity is O(D + O + F). Stable sorting makes evidence reproducible.

Important invariants:

- A desired resource missing from the observed snapshot is never treated as healthy.
- A newer observed version is a conflict, not an automatic overwrite.
- Partial execution is a distinct explanation, not a generic field mismatch.
- Cross-provider equality is explicit; the engine does not guess semantic equivalence.

## Compensation graph

`planCompensation` runs Kahn's algorithm over operation dependencies, so graph validation is O(V + E). A cycle yields `INVALID` and no steps. Executed operations with observed side effects are selected; reverse topological ordering preserves the dependency invariant that a dependent compensation occurs before its prerequisite. Independent components are labelled as branches. Operations without an explicit compensation action, or with `IRREVERSIBLE`/`NONE` reversibility, yield `ABSTAIN` and require manual intervention.

## Durable saga

`DurableSagaExecutor` stores a saga record and operation records in memory or SQLite. Each operation has a stable SHA-256 idempotency key derived from saga and operation IDs. The executor persists `RUNNING` before invoking an effect and `SUCCEEDED` immediately after the effect returns. If a process stops after the side effect but before the checkpoint, resume replays the same key; the provider contract must deduplicate it. A missing inverse transitions compensation to `MANUAL_INTERVENTION`.

The demo orchestrator uses `DurableSagaExecutor` with a SQLite-backed saga store in the default runtime, mirrors successful saga checkpoints into `DemoRunRecord.executedActionIds`, and persists hash-linked audit entries. `RECOVERY_PARTIAL` and `RECOVERING` are resumable states, while approval-denied, expired, and verification-failed states are safe stops.

## Provider contracts

Stripe, Notion, and Slack adapters expose inspect, mutation, and reread methods. The local provider world owns mutable state and returns provider-shaped records with synthetic identifiers. The official adapters keep request validation, error sanitization, test-mode checks, idempotency, and post-write rereads isolated from orchestration.

## Approval and verification

The plan hash covers the run, actions, risk, reversibility, approval preconditions, and expiry. Plan creation requests approval through the TEST Slack-shaped adapter. The browser route authenticates a configured reviewer token and derives the actor server-side; approval checks the exact actor and message, then execution rechecks expiry, actor, hash, and current state. Final verification is a fresh provider reread; an adapter response claiming success is not enough.

## Persistence choice

SQLite is the default because the project needs a reproducible durable boundary, not a new distributed service. WAL mode, busy timeouts, repository schemas, and separate Postgres abstractions preserve an upgrade path. Multi-node leases, queue delivery, and consensus are documented non-goals.
