# Security evidence

Recorded on 2026-12-14. No credentials or secret values are included here.

| Check | Result |
|---|---|
| `npm run security:secrets` | PASS |
| `gitleaks git --redact` and configured directory scan | PASS: 58 commits scanned and source tree clean; generated `.next`, graph cache, dependency, and browser artifacts are excluded by `.gitleaks.toml` |
| `npm audit --audit-level=high` | PASS: 0 vulnerabilities |
| `semgrep scan --config p/typescript --metrics=off --exclude node_modules --exclude .next .` | PASS: 0 findings, 74 rules, 73 targets |
| `trivy fs --scanners vuln,secret,misconfig .` | PASS: 0 vulnerabilities, secrets, or misconfigurations detected |

The first sandboxed Semgrep invocation could not initialize its certificate
store; the same scan was rerun in the network-enabled security environment and
completed with zero findings. This was an environment failure, not a suppressed
finding.

Residual risks and the live-provider boundary are documented in
[`docs/THREAT_MODEL.md`](../docs/THREAT_MODEL.md). The default application uses
only the stateful local TEST-mode provider world.
