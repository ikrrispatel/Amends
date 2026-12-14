# Publication readiness decision

Release candidate: `v0.2.0`.

The exact release tree is approved for publication under the standing
ProjectForge authorization after the local portfolio gate passes. It is an
independently authored MIT-licensed modernization with no copied reference
source, no detected secrets, no high-severity dependency vulnerabilities, a
reviewed approval boundary, durable local recovery evidence, and a browser
golden-flow test.

Local release evidence recorded on 2026-12-14:

- 71 tests: 70 passed, 1 intentional Neon integration skip;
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

- Repository: [ikrrispatel/Amends](https://github.com/ikrrispatel/Amends)
- Release: [v0.2.0](https://github.com/ikrrispatel/Amends/releases/tag/v0.2.0)
- Release target: commit `213e4948dbeea78cb29c0c68493c13ce7cf37280`
- GitHub Actions: [run 49399788352](https://github.com/ikrrispatel/Amends/actions/runs/49399788352) passed every job, including Playwright, Gitleaks, and npm audit.
- Repository description and topics: applied and verified through `gh repo view`.
- Profile README: [ikrrispatel/ikrrispatel](https://github.com/ikrrispatel/ikrrispatel) updated in commit [`35bfe0c`](https://github.com/ikrrispatel/ikrrispatel/commit/35bfe0c) with one evidence-backed Amends row change.
- Six pin recommendations: recorded in the root ProjectForge profile-sync artifact; no unsupported pin API mutation was attempted.

No force push, history rewrite, credential publication, or unsupported
performance claim was used.
