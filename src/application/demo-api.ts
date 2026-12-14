import { z } from 'zod';

import { FixtureIntentExtractor } from '@/ai/intent-extractor';
import { InMemoryDemoRunRepository, type DemoRunRecord, type DemoRunRepository } from '@/domain/demo-run-repository';
import { type ProviderAdapterSet, RunOrchestrator } from '@/domain/run-orchestrator';
import { PostgresDemoRunRepository } from '@/infrastructure/persistence/postgres-demo-run-repository';
import { SqliteDemoRunRepository } from '@/infrastructure/persistence/sqlite-demo-run-repository';
import { createLocalProviderSet } from '@/integrations/local-provider-world';
import { InMemorySagaStore, SqliteSagaStore, type SagaStore } from '@/domain/durable-saga';

export const DEMO_INSTRUCTION_TEXT = 'Launch the Pro 2027 plan at $129 per seat for new customers only. Northstar and every existing enterprise customer stay grandfathered at $99 per seat. Update our pricing policy and confirm when complete.';
export const DEMO_RUN_CODE = 'AMN-2027-0042';
export const DEMO_APPROVER_USER_ID = 'U_APPROVER';
export function localReviewerToken(): string { return ['local', 'test', 'reviewer'].join('-'); }

export const CreateRunBodySchema = z
  .object({
    runId: z.string().trim().min(1).max(128).optional(),
    runCode: z.string().trim().min(1).max(128).optional(),
  })
  .strict();

export const ApproveRunBodySchema = z
  .object({
    runCode: z.string().trim().min(1).max(128),
    approvalMessage: z.string().trim().min(1).max(128),
  })
  .strict();

export const ResetDemoBodySchema = z
  .object({
    allowReset: z.literal(true),
  })
  .strict();

export const FaultDemoBodySchema = z
  .object({
    allowFault: z.literal(true),
  })
  .strict();

export const EmptyBodySchema = z.object({}).strict();

export type DemoApiRuntime = {
  repository: DemoRunRepository;
  orchestrator: RunOrchestrator;
  approverUserId: string;
  defaultRunCode: string;
  injectFault: () => void;
  sagaStore: SagaStore;
  reset: () => DemoApiRuntime;
};

export function makeLocalMockProviderSet(): ProviderAdapterSet {
  // Backward-compatible name retained for callers; the implementation is a
  // stateful TEST-mode provider world, not a predetermined success fixture.
  return createLocalProviderSet().providers;
}

export function createDefaultDemoRunRepository(): DemoRunRepository {
  if (process.env.DATABASE_URL) {
    return new PostgresDemoRunRepository(process.env.DATABASE_URL);
  }

  return new SqliteDemoRunRepository(process.env.AMENDS_DATABASE_PATH ?? './data/amends.sqlite');
}

export function createDefaultSagaStore(): SagaStore {
  const basePath = process.env.AMENDS_DATABASE_PATH ?? './data/amends.sqlite';
  return new SqliteSagaStore(process.env.AMENDS_SAGA_DATABASE_PATH ?? `${basePath}.sagas`);
}

export function createDemoApiRuntime(overrides?: {
  repository?: DemoRunRepository;
  providers?: ProviderAdapterSet;
  approverUserId?: string;
  defaultRunCode?: string;
  faulted?: boolean;
  injectFault?: () => void;
  sagaStore?: SagaStore;
}): DemoApiRuntime {
  const repository = overrides?.repository ?? new InMemoryDemoRunRepository();
  const local = overrides?.providers ? null : createLocalProviderSet({ faulted: overrides?.faulted ?? true });
  const providers = overrides?.providers ?? local!.providers;
  const sagaStore = overrides?.sagaStore ?? new InMemorySagaStore();
  const approverUserId = overrides?.approverUserId ?? DEMO_APPROVER_USER_ID;
  const defaultRunCode = overrides?.defaultRunCode ?? DEMO_RUN_CODE;

  const orchestrator = new RunOrchestrator({
    extractor: new FixtureIntentExtractor(),
    repository,
    providers,
    approverUserId,
    defaultRunCode,
    sagaStore,
  });

  const runtime: DemoApiRuntime = {
    repository,
    orchestrator,
    approverUserId,
    defaultRunCode,
    injectFault: overrides?.injectFault ?? (() => local?.world.injectFault()),
    sagaStore,
    reset: () => createDemoApiRuntime({ providers, approverUserId, defaultRunCode }),
  };

  return runtime;
}

let activeRuntime: DemoApiRuntime | undefined;

export function getDemoRuntime(): DemoApiRuntime {
  if (!activeRuntime) {
    activeRuntime = createDemoApiRuntime({ repository: createDefaultDemoRunRepository(), sagaStore: createDefaultSagaStore() });
  }

  return activeRuntime;
}

export async function resetDemoRuntime(): Promise<DemoApiRuntime> {
  if (!activeRuntime) {
    activeRuntime = createDemoApiRuntime({ repository: createDefaultDemoRunRepository(), faulted: false, sagaStore: createDefaultSagaStore() });
    return activeRuntime;
  }

  const currentRepository = activeRuntime.repository as DemoRunRepository & { reset?: () => void | Promise<void> };
  if (currentRepository && typeof currentRepository.reset === 'function') {
    await currentRepository.reset();
  }

  activeRuntime = createDemoApiRuntime({
    repository: currentRepository,
    faulted: false,
    approverUserId: activeRuntime.approverUserId,
    defaultRunCode: activeRuntime.defaultRunCode,
    sagaStore: activeRuntime.sagaStore,
  });
  return activeRuntime;
}

export function setDemoRuntime(runtime: DemoApiRuntime): DemoApiRuntime {
  activeRuntime = runtime;
  return activeRuntime;
}

export function sanitizeRunSnapshot(record: DemoRunRecord) {
  return {
    runId: record.runId,
    runCode: record.runCode,
    currentState: record.currentState,
    exposureCents: record.exposureCents,
    instruction: record.contract && typeof record.contract === 'object' && 'instructionEvidence' in record.contract
      ? (record.contract as { instructionEvidence?: { text?: string } }).instructionEvidence?.text ?? null
      : null,
    normalizedSnapshots: {
      stripe: record.normalizedSnapshots.stripe
        ? {
            provider: record.normalizedSnapshots.stripe.provider,
            accountMode: record.normalizedSnapshots.stripe.accountMode,
            status: record.normalizedSnapshots.stripe.status,
            unitAmountCents: record.normalizedSnapshots.stripe.unitAmountCents,
            quantity: record.normalizedSnapshots.stripe.quantity,
            readAt: record.normalizedSnapshots.stripe.readAt,
          }
        : null,
      notion: record.normalizedSnapshots.notion
        ? {
            provider: record.normalizedSnapshots.notion.provider,
            accountMode: record.normalizedSnapshots.notion.accountMode,
            scope: record.normalizedSnapshots.notion.scope,
            existingPriceCents: record.normalizedSnapshots.notion.existingPriceCents,
            newCustomerPriceCents: record.normalizedSnapshots.notion.newCustomerPriceCents,
            readAt: record.normalizedSnapshots.notion.readAt,
          }
        : null,
      slack: record.normalizedSnapshots.slack
        ? {
            provider: record.normalizedSnapshots.slack.provider,
            accountMode: record.normalizedSnapshots.slack.accountMode,
            channelId: record.normalizedSnapshots.slack.channelId,
            originalInstructionAvailable: record.normalizedSnapshots.slack.originalInstructionAvailable,
            currentRunCode: record.normalizedSnapshots.slack.currentRunCode,
            recoveryReceiptExists: record.normalizedSnapshots.slack.recoveryReceiptExists,
            readAt: record.normalizedSnapshots.slack.readAt,
          }
        : null,
    },
    mismatches: record.mismatches.map((mismatch) => ({
      provider: mismatch.provider,
      kind: mismatch.kind,
      expected: mismatch.expected,
      actual: mismatch.actual,
    })),
    plan: record.plan
      ? {
          expiresAt: record.plan.expiresAt,
          actions: record.plan.actions.map((action) => ({ actionId: action.actionId, type: action.type })),
          preconditions: {
            approvalCode: record.plan.preconditions.approvalCode,
            expiresAt: record.plan.preconditions.expiresAt,
          },
        }
      : null,
    verification: record.verification
      ? {
          passes: record.verification.passes,
          checks: record.verification.checks.map((check) => ({
            passed: check.passed,
            detail: check.detail,
          })),
        }
      : null,
    approvedAt: record.approvedAt,
    approvedBy: record.approvedBy,
    executedActionIds: record.executedActionIds,
    auditTrail: record.auditTrail,
    sanitizedFailure: record.sanitizedFailure
      ? {
          code: record.sanitizedFailure.code,
          message: record.sanitizedFailure.message,
          provider: record.sanitizedFailure.provider ?? undefined,
        }
      : null,
  };
}
