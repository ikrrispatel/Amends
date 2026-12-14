# Amends decisions

## 2026-12-14 — Modernization boundary

- Keep the existing Stripe, Notion, and Slack adapter contracts so prior guarded behavior remains regression-tested.
- Use a local provider world as the default reproducible application. It is explicitly labeled simulation/test mode and owns mutable state rather than returning predetermined success responses.
- Keep SQLite as the default durable store and preserve the Postgres repository boundary. Do not add distributed infrastructure until the local failure semantics require it.
- Implement reusable reconciliation, graph planning, saga, and audit modules independently of the demo route. The demo is an integration proving those mechanisms, not their definition.
- Use deterministic structured extraction as the credential-free path. Optional model output is untrusted data and can only produce a validated contract.
- Treat irreversible operations as manual-intervention outcomes; never synthesize an inverse.

## Reference-derived design choices

- Temporal/Restate patterns inform checkpointed durable execution and replay, but Amends remains a small single-process SQLite implementation.
- Dapr informs provider-independent contracts and explicit state-store boundaries.
- Conductor informs inspectable workflow operation records and failure transitions.
- Stripe, Notion, and Slack SDK repositories inform adapter-specific validation/error boundaries only; no third-party source code is copied.
- Graph Engineering and Claude Swarm inform DAG explainability/replay terminology only; agent delegation is outside the runtime's trust boundary.
