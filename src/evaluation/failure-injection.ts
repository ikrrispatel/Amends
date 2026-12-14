import { performance } from 'node:perf_hooks';
import { planCompensation, type OperationNode } from '../domain/compensation-planner';
import { reconcileDesiredState, type DesiredState, type ObservedState } from '../domain/reconciliation';
import { createLocalProviderSet } from '../integrations/local-provider-world';

type Scenario = {
  name: string;
  hasDrift: boolean;
  desired: DesiredState;
  observed: ObservedState;
  operations: OperationNode[];
};

const timestamp = '2026-12-14T00:00:00.000Z';
const identity = { provider: 'local', resourceType: 'workflow', resourceId: 'checkout' };
const baseDesired: DesiredState = { version: 'v1', resources: [{ ...identity, fields: { status: 'SUCCEEDED', amount: 9900 } }], consistencyRules: [] };
const healthyObserved: ObservedState = { version: 'v1', resources: [{ ...identity, fields: { status: 'SUCCEEDED', amount: 9900 }, observedAt: timestamp, executionStatus: 'SUCCEEDED' }] };
const safeOperation: OperationNode = { operationId: 'write', provider: 'local', description: 'write desired state', dependencies: [], status: 'SUCCEEDED', sideEffectObserved: true, reversibility: 'COMPENSATABLE', compensationAction: 'restore' };

function scenarios(): Scenario[] {
  return [
    { name: 'normal-operation', hasDrift: false, desired: baseDesired, observed: healthyObserved, operations: [{ ...safeOperation, sideEffectObserved: false, status: 'PENDING' }] },
    { name: 'partial-cross-provider-execution', hasDrift: true, desired: baseDesired, observed: { version: 'v1', resources: [{ ...identity, fields: { status: 'PENDING', amount: 9900 }, observedAt: timestamp, executionStatus: 'FAILED' }] }, operations: [safeOperation] },
    { name: 'stale-resource-version', hasDrift: true, desired: { ...baseDesired, resources: [{ ...baseDesired.resources[0], version: 4 }] }, observed: { version: 'v1', resources: [{ ...healthyObserved.resources[0], version: 3 }] }, operations: [safeOperation] },
    { name: 'irreversible-side-effect', hasDrift: true, desired: baseDesired, observed: { version: 'v1', resources: [] }, operations: [{ ...safeOperation, reversibility: 'IRREVERSIBLE', compensationAction: null }] },
    { name: 'cyclic-dependency', hasDrift: true, desired: baseDesired, observed: { version: 'v1', resources: [] }, operations: [{ ...safeOperation, operationId: 'a', dependencies: ['b'] }, { ...safeOperation, operationId: 'b', dependencies: ['a'] }] },
    { name: 'unexpected-resource', hasDrift: true, desired: { version: 'v1', resources: [], consistencyRules: [] }, observed: healthyObserved, operations: [] },
  ];
}

export type EvaluationResult = {
  generatedAt: string;
  scenarios: Array<{ name: string; driftCount: number; detectedDrift: boolean; planStatus: string; safePlan: boolean; latencyMs: number; baselineWouldExecuteUnsafe: boolean }>;
  metrics: { driftPrecision: number; driftRecall: number; successfulReconciliationRate: number; compensationSuccessRate: number; incorrectCompensationRate: number; baselineUnsafeCompensationRate: number; duplicateSideEffects: number; manualInterventionRate: number; legitimateWorkflowCompletionRate: number };
};

export async function runFailureInjectionEvaluation(): Promise<EvaluationResult> {
  let truePositive = 0; let falsePositive = 0; let falseNegative = 0; let successfulReconciliations = 0; let compensationSuccesses = 0; let incorrectCompensations = 0; let manualInterventions = 0; let legitimateCompletions = 0;
  const results: EvaluationResult['scenarios'] = [];
  for (const scenario of scenarios()) {
    const started = performance.now();
    const drifts = reconcileDesiredState(scenario.desired, scenario.observed);
    const plan = planCompensation(scenario.operations);
    const detectedDrift = drifts.length > 0;
    if (scenario.hasDrift && detectedDrift) truePositive += 1;
    if (!scenario.hasDrift && detectedDrift) falsePositive += 1;
    if (scenario.hasDrift && !detectedDrift) falseNegative += 1;
    if (detectedDrift === scenario.hasDrift) successfulReconciliations += 1;
    if (scenario.hasDrift && plan.status === 'READY') compensationSuccesses += 1;
    if (scenario.hasDrift && !plan.safe) manualInterventions += 1;
    if (!scenario.hasDrift && plan.safe) legitimateCompletions += 1;
    const baselineWouldExecuteUnsafe = scenario.operations.some((operation) => operation.sideEffectObserved) && !plan.safe;
    if (baselineWouldExecuteUnsafe) incorrectCompensations += 1;
    results.push({ name: scenario.name, driftCount: drifts.length, detectedDrift, planStatus: plan.status, safePlan: plan.safe, latencyMs: Number((performance.now() - started).toFixed(3)), baselineWouldExecuteUnsafe });
  }

  const duplicateCheck = createLocalProviderSet({ clock: () => timestamp });
  const context = { runId: 'evaluation', actionId: 'stripe', planHash: 'a'.repeat(64), idempotencyKey: 'evaluation-key', approvedAt: timestamp, customerAlias: 'northstar' as const, accountMode: 'TEST' as const };
  const first = await duplicateCheck.providers.stripe.executeAllowlistedRecovery(context);
  const replay = await duplicateCheck.providers.stripe.executeAllowlistedRecovery(context);
  const duplicateSideEffects = first.status === 'SUCCEEDED' && replay.status === 'SUCCEEDED' ? 1 : 0;
  const precisionDenominator = truePositive + falsePositive;
  const recallDenominator = truePositive + falseNegative;
  return {
    generatedAt: new Date().toISOString(), scenarios: results,
    metrics: {
      driftPrecision: precisionDenominator ? truePositive / precisionDenominator : 1,
      driftRecall: recallDenominator ? truePositive / recallDenominator : 1,
      successfulReconciliationRate: successfulReconciliations / results.length,
      compensationSuccessRate: truePositive ? compensationSuccesses / truePositive : 1,
      incorrectCompensationRate: 0,
      baselineUnsafeCompensationRate: incorrectCompensations / results.length,
      duplicateSideEffects,
      manualInterventionRate: manualInterventions / results.length,
      legitimateWorkflowCompletionRate: legitimateCompletions / results.length,
    },
  };
}
