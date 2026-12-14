# Dependency evidence

Recorded on 2026-12-14.

- `npm ci` completed from the committed lockfile.
- Next.js is pinned to `16.5.1` and Zod is pinned to `4.6.7` after the audit
  remediation.
- `npm audit --audit-level=high` reports zero vulnerabilities.
- The supported runtime is Node `>=20.20.2 <21`; CI uses Node 20.20.2.
- The host used for this run was Node `v26.15.0`, which emits an engine warning
  during installation but does not change the locked dependency audit.
