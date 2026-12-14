# Amends threat model

## Assets

- Desired-state contracts and provider snapshots.
- Plan hashes, reviewer identity, expiry, and recovery checkpoints.
- Provider credentials and sanitized provider responses.
- Audit ordering and recovery outcomes.

## Threats and controls

| Threat | Control | Residual risk |
|---|---|---|
| Unauthorized compensation | exact actor allowlist, approval grammar, plan hash, expiry, rate limits | host/application identity is not a full enterprise IAM system |
| Stale approval or replay | plan hash and expiry rechecked; deterministic idempotency key; state reread before mutation | a provider can change state immediately after a reread; use provider version/precondition support in live adapters |
| Duplicate refund/transaction | allowlisted actions, stable idempotency keys, provider receipts, checkpointed replay | provider must honor the contract; local world does |
| Malicious or malformed provider response | Zod parsing, provider-specific error classification, no raw response returned | compromised credentials or provider-side semantic errors remain outside the adapter |
| Prompt injection/model overreach | model output is schema-validated and cannot select IDs/actions/approvers; deterministic correctness engine remains authoritative | model adapter quality is not a correctness proof |
| Audit manipulation | ordered hash-linked audit ledger and export verification | storage/database administrators can rewrite both data and code; this is tamper-evident, not tamper-proof |
| Secret exposure | environment-only credentials, `.env` ignore rules, sanitized errors, historical Gitleaks scan | operator may still misconfigure a host or CI secret |
| Cross-session leakage | repository keys by run ID, sanitized snapshots, no provider secrets in records | multi-tenant isolation and encryption at rest are not provided |
| Irreversible work | explicit reversibility metadata and `ABSTAIN`/manual intervention outcome | manual operators must complete the corrective action |
| Resource exhaustion | bounded schemas, per-route rate limiting, SQLite busy timeout, bounded retries | no distributed quota or admission controller |

## Security validation

The release gate runs `npm run security:secrets`, Gitleaks history scanning, `npm audit`, Semgrep when available, and Trivy filesystem scanning when available. Findings are recorded rather than suppressed. Live provider credentials are not required for the reproducible path and no real financial transaction is executed.
