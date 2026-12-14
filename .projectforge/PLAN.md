# Amends modernization plan

## Classification

- Domain: distributed systems, backend engineering, AI infrastructure, full-stack engineering.
- Complexity: flagship. The core evidence must cover deterministic state comparison, dependency-aware compensation, durable checkpoints, authorization, failure recovery, security, performance, and browser behavior.
- Scope: preserve Amends' identity and existing provider contracts while replacing the fixed demo path with a truthful local provider world and reusable recovery primitives.
- Non-goals: live financial writes, a replacement for Temporal/Restate/Dapr, multi-node consensus, or claims of production-scale performance.

## Acceptance evidence

1. Desired and observed state are canonicalized and compared field-by-field with missing, unexpected, stale, version-conflict, partial-execution, and cross-provider drift classifications.
2. Dependency graphs are validated, cycles are rejected, and compensation plans reverse only safe, executed operations while explicitly abstaining on irreversible work.
3. Recovery checkpoints persist before and after each provider action; a resumed run uses the same idempotency key and cannot duplicate a side effect.
4. Local Stripe, Notion, and Slack services own mutable state, expose provider-shaped contracts, and make the default demo perform real state transitions.
5. Approvals are bound to a plan hash, actor, expiry, and current provider state; stale or revoked approvals cannot execute.
6. Audit events are durable, ordered, hash-linked, exportable, and verifiable without claiming tamper-proof storage.
7. Offline deterministic intent extraction works without credentials; model output is schema-validated and never authorizes provider mutation.
8. Failure-injection evaluation measures detection and recovery outcomes from reproducible cases; benchmarks report measured latency/throughput with methodology.
9. The UI renders actual run state, drift, graph plan, approval state, checkpoints, verification, and audit evidence, including loading/error/empty states.
10. CI runs typecheck, lint, tests, build, secret scan, dependency audit, and static security checks with secret-safe logs.

## Portfolio differentiation

- Closest overlap: `resolve` and `relay-shopping-agent` share guarded recovery semantics; `agent-security-control-plane` shares authorization and audit concerns.
- New competency: a deterministic desired-state reconciliation engine plus durable, checkpointed cross-provider compensation execution.
- Differentiation requirement: the core must remain provider-independent and testable without an LLM or live API credentials; the UI is evidence-only.
- Target roles: distributed-systems engineer, AI infrastructure engineer, backend/platform engineer, and quantitative software engineer.

## Milestone order

1. Reference intelligence, baseline audit, and release-safe project records.
2. Deterministic reconciliation model and drift classifier.
3. Dependency-aware compensation planner.
4. Durable saga/checkpoint and hash-linked audit primitives.
5. Stateful local providers, intent extraction, and guarded orchestrator integration.
6. Failure-injection evaluation and reproducible benchmarks.
7. Evidence-driven UI, documentation, CI, and security hardening.
8. Independent review, remediation, final gates, publication, and profile synchronization.
