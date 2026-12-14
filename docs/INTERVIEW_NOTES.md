# Interview preparation notes

## Explain the core algorithm

The reconciler maps desired and observed resources by a stable composite identity, normalizes provider representations, compares versions and fields, then evaluates explicit cross-provider rules. It is deterministic, explainable, and independent of model output. Its complexity is O(D + O + F + R); the main trade-off is memory for maps in exchange for predictable lookup time.

The planner validates a directed acyclic operation graph with Kahn's algorithm. Compensation is reverse topological order because a dependent write must be corrected before its prerequisite. Independent branches can be scheduled separately, but the implementation still emits a stable order for reproducible evidence. Irreversible work is not assigned a fictional inverse; the planner abstains.

## Distributed consistency trade-offs

Amends does not claim atomic cross-provider transactions. It uses a saga: each provider action commits independently, durable checkpoints record progress, idempotency keys make replay safe, and final reads verify the business invariant. This provides at-least-once invocation with idempotent effects, not exactly-once delivery. A provider that does not support idempotency or conditional writes must remain a manual-review boundary.

## Failure scenarios

- If the process stops after Stripe mutates but before the checkpoint, resume invokes the same key. The provider returns a deduplicated result and the checkpoint advances.
- If a Notion reread shows a changed version after planning, preconditions fail and approval must be renewed.
- If compensation itself fails, the saga preserves completed checkpoints and transitions to a resumable partial state.
- If the graph contains a cycle or an irreversible side effect, planning returns `INVALID` or `ABSTAIN` with no executable steps.
- If final verification fails, Amends records the actual snapshot and stops rather than claiming success.

## Why the model is not the safety kernel

An LLM can be useful for extracting structured intent, but it is not trusted to decide whether a charge, policy, or communication is correct. Schema validation limits the data shape; allowlists limit actions; the deterministic reconciler decides drift; the approval boundary decides authorization; provider rereads decide final correctness.

## Performance interpretation

The benchmark reports p50/p95/p99 for synthetic in-process comparison, graph planning, and a ten-operation saga. These numbers measure algorithmic overhead on the recorded host, not provider latency, network behavior, or production capacity. Any capacity claim requires representative provider contracts, concurrency tests, hardware metadata, and a workload-specific SLO.
