# CI evidence

The workflow in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) uses
least-privilege `contents: read` permissions and Node 20.20.2. It runs:

1. locked dependency installation;
2. typecheck, lint, tests, and the webpack production build;
3. deterministic evaluation and benchmark generation;
4. secret scanning, the official Gitleaks Action, and a high-severity npm audit.

All equivalent local commands passed on 2026-12-14. GitHub Actions status is
verified separately after publication; this file does not claim remote CI
success before the workflow has run.
