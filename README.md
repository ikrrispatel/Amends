# Amends

Amends is a deterministic recovery control plane for cross-provider workflows. It compares a structured desired state with fresh provider observations, classifies execution drift, previews dependency-aware compensations, requires an approval bound to the exact plan, checkpoints each side effect, and verifies the final state.

The default application is deliberately reproducible: Stripe, Notion, and Slack are stateful local TEST-mode provider services backed by application state. They are not live provider integrations and never touch real financial accounts. Live adapters remain available only behind explicit provider credentials and test-mode guards.

## Why this exists

An API returning `200 OK` does not prove that a multi-system business outcome is correct. A workflow can update billing, policy, and communication systems partially, leaving an execution that is locally successful but globally inconsistent. Amends treats the intended outcome as a contract and recovery as a guarded state machine.

## Demonstrated workflow

1. Reset the local TEST world to the expected baseline, then explicitly inject the synthetic successful-but-wrong fault.
2. Start an inspection from the UI or `POST /api/runs`.
3. Read mutable TEST-mode provider state and normalize it into a persisted run snapshot.
4. Classify field, version, partial-execution, missing, unexpected, and cross-provider drift.
5. Preview a plan with stable action IDs and plan-hash preconditions; the TEST Slack adapter receives the approval request.
6. Enter the configured local reviewer token and exact approval command as the human boundary.
7. Execute allowlisted compensations with stable idempotency keys, a durable saga checkpoint, and a SQLite run lease after every action.
8. Reread every provider and show five business verification checks plus the persisted audit trail.

The interface starts empty; displayed values come from the run repository. Use `Reset baseline`, then `Inject fault`, to reproduce the synthetic incident.

## Architecture

```text
instruction -> schema-validated intent -> desired state
                                      |
provider adapters -> normalized observed state -> reconciliation -> drift
                                                               |
                                    dependency graph -> compensation preview
                                                               |
                              human approval (hash + actor + expiry)
                                                               |
                         durable saga checkpoints -> provider side effects
                                                               |
                           fresh rereads -> verification -> audit evidence
```

The reusable mechanisms are in [`docs/ARCHITECTURE_V2.md`](docs/ARCHITECTURE_V2.md):

- `src/domain/reconciliation.ts` performs deterministic O(D + O + F + R) comparison with provider equivalence rules.
- `src/domain/compensation-planner.ts` validates DAGs, rejects cycles, reverses safe executed work, groups independent branches, and abstains on irreversible operations.
- `src/domain/durable-saga.ts` persists operation state, retries/resumes running checkpoints, and returns manual intervention when compensation has no explicit inverse.
- `src/domain/audit-ledger.ts` provides ordered hash-linked export and verification. It is tamper-evident, not tamper-proof.
- `src/integrations/local-provider-world.ts` owns mutable local provider state and deduplicates repeated side effects.

## Run locally

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`, then select `Start inspection`, `Preview plan`, `Approve exact plan`, and `Execute and verify`.

Useful validation commands:

```bash
npm run typecheck
npm run lint
npm test
npm run evaluate
npm run benchmark
npm run test:browser
npm run build
npm run security:secrets
npm audit
```

Evaluation and benchmark evidence is written to [`reports/evaluation/failure-injection.json`](reports/evaluation/failure-injection.json) and [`reports/benchmarks/latest.json`](reports/benchmarks/latest.json). The workload is synthetic and in-process; it excludes provider network latency and is not a production-capacity claim.

## Security boundaries

- Only TEST mode is accepted by the default recovery path; the Stripe adapter rejects live keys and unknown IDs.
- The browser approval route derives the reviewer actor server-side and requires `AMENDS_REVIEWER_TOKEN`; the development-only fallback is a synthetic local token, while production fails closed when it is unset.
- The optional live Slack approval-request bridge is disabled unless `AMENDS_LIVE_SLACK_ENABLED=true`, `SLACK_ACCOUNT_MODE=TEST`, and a server-only `AMENDS_SLACK_ROUTE_TOKEN` are configured.
- Model output is untrusted structured data. It cannot select provider IDs, authorize a reviewer, or bypass state verification.
- Approvals bind the run code, plan hash, actor allowlist, expiry, and pre-recovery state. State changes require a fresh inspection/reapproval.
- Compensations are allowlisted and idempotent. No generic inverse is inferred for irreversible operations.
- API errors are sanitized and routes are rate-limited. Secrets are environment-only and ignored by Git.

See [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md) for assets, trust boundaries, threats, mitigations, and residual risk.

## Evidence ledger

| Claim | Reproduce | Evidence / limit |
|---|---|---|
| Core tests pass | `npm test` | 66 passing, 1 provider integration intentionally skipped in the recorded run; see CI and test output |
| Production bundle builds | `npm run build` | Next.js webpack build; webpack is selected for reproducible worker behavior in this environment |
| Secret scan is clean | `npm run security:secrets` and Gitleaks history scan | synthetic IDs only; historical scan covered the upstream 58-commit history |
| Dependency audit is clean | `npm audit` | advisory service reported 0 vulnerabilities after pinned Next/Zod and transitive fixes |
| Recovery metrics exist | `npm run evaluate` | six deterministic failure cases; no live-provider or production-scale claim |
| Latency measurements exist | `npm run benchmark` | p50/p95/p99 in-process host measurements; rerun on target hardware before comparison |

## Reference and license provenance

No third-party source code was copied. Architectural patterns and licenses are recorded in [`references/REFERENCE_ANALYSIS.md`](references/REFERENCE_ANALYSIS.md) and [`references/LICENSE_REVIEW.md`](references/LICENSE_REVIEW.md). Independently authored work is released under [`LICENSE`](LICENSE). Historical demo material remains clearly separated from reproducible runtime evidence.

## Limitations and non-goals

Amends is not a distributed consensus system, hosted workflow service, live payment operator, or replacement for Temporal, Restate, Dapr, or Conductor. SQLite provides a durable single-process boundary; Postgres remains an adapter boundary but is not exercised by the default local evaluation. Recovery is compensating, not magically reversible. Network outages, provider-specific rate limits, and manual remediation remain explicit operational concerns.

For algorithm trade-offs and interview preparation, see [`docs/INTERVIEW_NOTES.md`](docs/INTERVIEW_NOTES.md).
