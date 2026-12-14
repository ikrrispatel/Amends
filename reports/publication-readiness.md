# Publication readiness decision

Release candidate: `v0.2.0`.

The exact release tree is approved for publication under the standing
ProjectForge authorization after the local portfolio gate passes. It is an
independently authored MIT-licensed modernization with no copied reference
source, no detected secrets, no high-severity dependency vulnerabilities, a
reviewed approval boundary, durable local recovery evidence, and a browser
golden-flow test.

Local release evidence recorded on 2026-12-14:

- 67 tests: 66 passed, 1 intentional Neon integration skip;
- typecheck, lint, webpack production build, and Playwright golden workflow
  passed;
- six-scenario failure-injection evaluation regenerated with 1.0 drift
  precision/recall, zero incorrect compensation, and zero duplicate side
  effects;
- benchmark artifacts regenerated with p50/p95/p99 methodology and explicit
  synthetic-host limitations;
- secret scanner, Gitleaks history scan, npm audit, Semgrep, and Trivy passed
  with zero findings;
- independent review findings and remediations are recorded in
  [`reports/independent-review/2026-12-14-amends.md`](independent-review/2026-12-14-amends.md);
- live Slack bridge is disabled by default and production approval fails closed
  without a configured reviewer token.

The default demo uses a stateful local TEST provider world and does not contact
Stripe, Notion, or Slack. This is an explicit reproducibility boundary, not a
claim of live-provider validation.

## Publication verification

Remote repository, release, Actions, metadata, and profile synchronization
links are appended after push and remote verification. No force push, history
rewrite, credential publication, or unsupported performance claim is allowed.
