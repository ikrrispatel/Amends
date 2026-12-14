# License and provenance review

Inspection date: 2026-12-14.

- The upstream Amends repository had no tracked license in the initial audit. This modernization adds an MIT license for independently authored work; the existing history and attribution are preserved.
- No code is copied from the reference repositories. Their architectural patterns are summarized in `REFERENCE_ANALYSIS.md`.
- Temporal and Stripe/Notion/Slack SDK repositories expose MIT metadata; Dapr and archived Conductor expose Apache-2.0 metadata; Graph Engineering and Claude Swarm expose MIT metadata. Restate's GitHub metadata did not expose an SPDX license in this inspection, so no implementation material is reused from it.
- Existing `public/amends-demo.mp4` and README links are retained as historical project material, not presented as reproducible runtime evidence.
- ChronoMCP provenance is recorded at https://github.com/chronomcp/chronomcp, MIT, reference commit `10803b54702a1a26805f45d713fc86c37c75484b`. Its Phase 0 integration was not retained, and no ChronoMCP source was copied.
- Runtime dependencies remain the existing Next.js/React/Zod/SQLite/Postgres stack. No provider SDK is added because live credentials are intentionally unavailable and local provider services are the honest default.
- All secrets remain environment-only; `.env*` is ignored except `.env.example`. Test data uses synthetic identifiers and TEST mode.
