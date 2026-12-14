# Graph Report - Amends  (2026-12-14)

## Corpus Check
- 109 files · ~44,120 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .example 1, .toml 1)

## Summary
- 851 nodes · 1635 edges · 53 communities (41 shown, 12 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e5ea079c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- demo-api.ts
- integrations/stripe.ts
- integrations/slack.ts
- DemoRunRecord
- integrations/notion.ts
- demo-types.ts
- recovery.ts
- DemoRunRepository
- run-orchestrator.ts
- Amends
- person-a-phase-2.test.ts
- reconciliation.ts
- durable-saga.ts
- compilerOptions
- Checkpoints
- ci.yml
- demo-run-repository.ts
- audit-ledger.ts
- Product Requirements Document — Amends IntentLock
- Architecture — Amends IntentLock
- sqlite.ts
- failure-injection.ts
- HomePage
- Amends AI Implementation Rules
- Implementation Plan — Amends IntentLock
- devDependencies
- LocalProviderWorld
- compensation-planner.ts
- package.json
- scripts
- scan-secrets.mjs
- Amends V2 architecture
- dependencies
- rate-limit.ts
- recovery.test.ts
- eslint.config.mjs
- layout.tsx
- Amends modernization plan
- ref_node_assert
- Amends decisions
- README-before-scaffold.md
- postcss.config.mjs
- MILESTONES.md
- STATUS.md
- reconcileDesiredState
- IntentContractV1
- reconciliation.test.ts
- 9. Provider adapters
- AGENTS.md
- benchmarks.md
- dependencies.md
- domain-validation.md
- tests.md

## God Nodes (most connected - your core abstractions)
1. `zod` - 28 edges
2. `DemoRunRecord` - 24 edges
3. `RunOrchestrator` - 21 edges
4. `PostgresDemoRunRepository` - 21 edges
5. `SlackProviderAdapter` - 21 edges
6. `enforceRateLimit()` - 20 edges
7. `errorResponse()` - 20 edges
8. `jsonResponse()` - 19 edges
9. `getDemoRuntime()` - 18 edges
10. `NotionProviderAdapter` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Durable saga` --references--> `DurableSagaExecutor`  [INFERRED]
  docs/ARCHITECTURE_V2.md → src/domain/durable-saga.ts
- `P0 features` --references--> `OutcomeContractV1`  [INFERRED]
  docs/PRD.md → src/domain/orchestration.ts
- `Reconciliation` --references--> `reconcileDesiredState()`  [INFERRED]
  docs/ARCHITECTURE_V2.md → src/domain/reconciliation.ts
- `Compensation graph` --references--> `planCompensation()`  [INFERRED]
  docs/ARCHITECTURE_V2.md → src/domain/compensation-planner.ts
- `Findings and disposition` --references--> `DurableSagaExecutor`  [INFERRED]
  reports/independent-review/2026-12-14-amends.md → src/domain/durable-saga.ts

## Import Cycles
- None detected.

## Communities (53 total, 12 thin omitted)

### Community 0 - "demo-api.ts"
Cohesion: 0.10
Nodes (42): zod, API_HEADERS, enforceRateLimit(), enforceSlackMutationGate(), errorResponse(), jsonResponse(), routeFailureResponse(), runIdSchema() (+34 more)

### Community 1 - "integrations/stripe.ts"
Cohesion: 0.07
Nodes (31): createOfficialStripeClient(), retrieveSubscription(), createSyntheticStripeClient(), SyntheticStripeClient, SyntheticStripeRecord, invoiceFingerprint(), OfficialStripeSdk, requireId() (+23 more)

### Community 2 - "integrations/slack.ts"
Cohesion: 0.09
Nodes (22): nextConfig, next, GET(), adapter(), GET(), createSlackProviderAdapter(), parseMessages(), record() (+14 more)

### Community 3 - "DemoRunRecord"
Cohesion: 0.06
Nodes (15): repository, AuditEvent, AuditEventSchema, DemoRunRecord, RunAuditEntry, RunOrchestrator, RunState, createPostgresDemoRunRepository() (+7 more)

### Community 4 - "integrations/notion.ts"
Cohesion: 0.08
Nodes (33): adapter(), GET(), RecoveryAction, ORCHESTRATOR_ACCOUNT_MODE, ProviderAdapterSet, ProviderInspectResult, LocalProviderWorldOptions, LocalProviderWorldSnapshot (+25 more)

### Community 5 - "demo-types.ts"
Cohesion: 0.09
Nodes (23): ApplicationStateCardProps, statusLabels, statusStyles, AuditTimelineProps, toneStyles, ApplicationCardData, ApplicationField, ApplicationName (+15 more)

### Community 6 - "recovery.ts"
Cohesion: 0.20
Nodes (11): canonicalizeForHash(), createCanonicalRecoveryPlanHash(), ensureAllowedRecoveryAction(), isAllowedRecoveryAction(), ProviderAliasSchema, RECOVERY_ACTION_ALLOWLIST, RECOVERY_ACTION_TYPES, RecoveryActionIdSchema (+3 more)

### Community 8 - "run-orchestrator.ts"
Cohesion: 0.19
Nodes (14): makeLocalMockProviderSet(), buildCanonicalPlanHashSeed(), buildRecoveryPlan(), BusinessMismatch, calculateExposureCents(), CANONICAL_SLACK_INSTRUCTION, compareContractToNormalizedState(), createDefaultRecoveryActions() (+6 more)

### Community 9 - "Amends"
Cohesion: 0.07
Nodes (23): Distributed consistency trade-offs, Explain the core algorithm, Failure scenarios, Interview preparation notes, Performance interpretation, Why the model is not the safety kernel, Amends threat model, Assets (+15 more)

### Community 10 - "person-a-phase-2.test.ts"
Cohesion: 0.19
Nodes (11): DEMO_FALLBACK_CONTRACT, FixtureIntentExtractor, IntentExtractor, IntentExtractorSchema, OpenAIIntentExtractor, StructuredIntentRequest, DEFAULT_OUTCOME_CONTRACT, IntentContractV1Schema (+3 more)

### Community 11 - "reconciliation.ts"
Cohesion: 0.11
Nodes (19): ConsistencyRule, ConsistencyRuleSchema, DesiredResource, DesiredResourceSchema, DesiredStateSchema, Drift, drift(), DriftSchema (+11 more)

### Community 12 - "durable-saga.ts"
Cohesion: 0.06
Nodes (26): Final review conclusion, Findings and disposition, Independent review and remediation, Publication readiness decision, Publication verification, main(), percentile(), states() (+18 more)

### Community 13 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 14 - "Checkpoints"
Cohesion: 0.11
Nodes (17): Checkpoints, Demo responsibilities, Emergency fallback, Master schedule, Ownership if someone finishes early, Roles, T+100, T+140 (+9 more)

### Community 15 - "ci.yml"
Cohesion: 0.10
Nodes (18): jobs, quality, name, on, pull_request, push, permissions, contents (+10 more)

### Community 16 - "demo-run-repository.ts"
Cohesion: 0.15
Nodes (14): DemoRunRecordSchema, RunAuditEntrySchema, VerificationCheckSchema, VerificationResult, VerificationResultSchema, NormalizedStateV1Schema, NotionNormalizedState, NotionNormalizedStateSchema (+6 more)

### Community 17 - "audit-ledger.ts"
Cohesion: 0.19
Nodes (6): AuditLedger, AuditLedgerEvent, AuditLedgerEventSchema, canonical(), eventHash(), PayloadSchema

### Community 18 - "Product Requirements Document — Amends IntentLock"
Cohesion: 0.12
Nodes (16): 10. Failure behavior, 1. Product statement, 2. User and problem, 3. Locked demonstration, 4. Core user journey, 5. Required features, 6. Five final verification checks, 7. Success metrics (+8 more)

### Community 19 - "Architecture — Amends IntentLock"
Cohesion: 0.12
Nodes (16): 5. LLM boundary, 10. API controls, 11. Observability, 12. Verification and testing, 1. Architecture objective, 2. Stack, 3. Trust boundaries, 4. System flow (+8 more)

### Community 20 - "sqlite.ts"
Cohesion: 0.19
Nodes (10): AuditEventType, AuditMetadataSchema, RecoveryActionTypeSchema, RunStateSchema, VALID_RUN_STATE_TRANSITIONS, ActionRecord, ActionRow, JsonObjectSchema (+2 more)

### Community 21 - "failure-injection.ts"
Cohesion: 0.24
Nodes (9): baseDesired, EvaluationResult, healthyObserved, identity, runFailureInjectionEvaluation(), safeOperation, Scenario, scenarios() (+1 more)

### Community 22 - "HomePage"
Cohesion: 0.27
Nodes (14): HomePage(), approvePlan(), createPlan(), injectFault(), recover(), refresh(), reset(), startRun() (+6 more)

### Community 23 - "Amends AI Implementation Rules"
Cohesion: 0.15
Nodes (12): 1. Prime directive, 2. Authority and phase control, 3. Locked scope, 4. ChronoMCP boundary, 6. Security invariants, 7. Coding constraints, 8. Claims forbidden, 9. Definition of complete (+4 more)

### Community 24 - "Implementation Plan — Amends IntentLock"
Cohesion: 0.15
Nodes (12): Implementation Plan — Amends IntentLock, Operating rule, Phase 0 — Repository, upstream spike, and decision lock, Phase 1 — Deterministic domain core, Phase 2 — Real application spike and adapters, Phase 3 — Semantic inspection and incident creation, Phase 4 — Approval, compensation, and verification, Phase 5 — Judge-facing dashboard (+4 more)

### Community 25 - "devDependencies"
Cohesion: 0.13
Nodes (13): devDependencies, @playwright/test@1.66.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@4.23.13, @types/react-dom@^19, typescript@^5, @playwright/test (+5 more)

### Community 27 - "compensation-planner.ts"
Cohesion: 0.21
Nodes (11): Compensation graph, branchFor(), CompensationPlan, CompensationPlanSchema, CompensationStep, CompensationStepSchema, OperationNode, OperationNodeSchema (+3 more)

### Community 28 - "package.json"
Cohesion: 0.15
Nodes (12): @types/better-sqlite3@9.6.0, @types/node@^20, @types/react@^19, engines, node, name, packageManager, private (+4 more)

### Community 29 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, benchmark, build, db:migrate, dev, evaluate, lint, security:secrets (+4 more)

### Community 30 - "scan-secrets.mjs"
Cohesion: 0.27
Nodes (7): IGNORED, isIgnored(), isLocalEnvFile(), ROOT, rules, scanFile(), walk()

### Community 31 - "Amends V2 architecture"
Cohesion: 0.33
Nodes (6): Amends V2 architecture, Approval and verification, Durable saga, Persistence choice, Provider contracts, Reconciliation

### Community 32 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, better-sqlite3@12.11.1, next@16.5.1, postgres@^3.4.9, react-dom@19.2.8, zod@4.6.7, better-sqlite3, postgres (+1 more)

### Community 33 - "rate-limit.ts"
Cohesion: 0.36
Nodes (5): GET(), consume(), Entry, normalizeIp(), store

### Community 34 - "recovery.test.ts"
Cohesion: 0.17
Nodes (13): ActionExecutionRecord, ActionExecutionRecordSchema, createIdempotencyKey(), recordFailedExecution(), SanitizedFailure, SanitizedFailureSchema, RecoveryActionSchema, RecoveryPlanHashPayloadSchema (+5 more)

### Community 35 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.3.5, eslint, eslint-config-next

### Community 36 - "layout.tsx"
Cohesion: 0.33
Nodes (3): react@19.2.8, react, metadata

### Community 37 - "Amends modernization plan"
Cohesion: 0.33
Nodes (5): Acceptance evidence, Amends modernization plan, Classification, Milestone order, Portfolio differentiation

### Community 39 - "Amends decisions"
Cohesion: 0.50
Nodes (3): 2026-12-14 — Modernization boundary, Amends decisions, Reference-derived design choices

### Community 44 - "reconcileDesiredState"
Cohesion: 0.32
Nodes (8): canonicalizeState(), fieldKey(), identityOf(), indexResources(), normalize(), reconcileDesiredState(), valueAt(), resourceKey()

### Community 45 - "IntentContractV1"
Cohesion: 0.33
Nodes (4): Boundaries, StructuredIntentProvider, extractIntentContract(), IntentContractV1

### Community 46 - "reconciliation.test.ts"
Cohesion: 0.40
Nodes (4): DesiredState, ObservedState, desired, observed

### Community 47 - "9. Provider adapters"
Cohesion: 0.50
Nodes (4): 9. Provider adapters, Notion, Slack, Stripe

## Knowledge Gaps
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `zod` connect `demo-api.ts` to `dependencies`, `integrations/stripe.ts`, `recovery.test.ts`, `DemoRunRecord`, `integrations/notion.ts`, `integrations/slack.ts`, `recovery.ts`, `run-orchestrator.ts`, `person-a-phase-2.test.ts`, `reconciliation.ts`, `durable-saga.ts`, `demo-run-repository.ts`, `audit-ledger.ts`, `sqlite.ts`, `compensation-planner.ts`, `package.json`?**
  _High betweenness centrality (0.210) - this node is a cross-community bridge._
- **Should `demo-api.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09871031746031746 - nodes in this community are weakly interconnected._
- **Why does `OutcomeContractV1` connect `Architecture — Amends IntentLock` to `run-orchestrator.ts`, `Product Requirements Document — Amends IntentLock`, `integrations/notion.ts`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `integrations/stripe.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06778476589797344 - nodes in this community are weakly interconnected._
- **Why does `Amends V2 architecture` connect `Amends V2 architecture` to `Amends`, `compensation-planner.ts`, `IntentContractV1`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `integrations/slack.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09413067552602436 - nodes in this community are weakly interconnected._
- **Should `DemoRunRecord` be split into smaller, more focused modules?**
  _Cohesion score 0.06400409626216078 - nodes in this community are weakly interconnected._