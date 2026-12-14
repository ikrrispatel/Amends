import assert from 'node:assert/strict';
import test from 'node:test';
import { FixtureIntentExtractor } from '../ai/intent-extractor';
import { InMemoryDemoRunRepository } from './demo-run-repository';
import { RunOrchestrator, type ProviderAdapterSet } from './run-orchestrator';
import { createLocalProviderSet } from '../integrations/local-provider-world';

test('approval cannot execute after a provider changes the inspected state', async () => {
  const local = createLocalProviderSet({ clock: () => '2026-12-14T00:00:00.000Z' });
  let changed = false;
  const providers: ProviderAdapterSet = {
    ...local.providers,
    stripe: {
      ...local.providers.stripe,
      inspect: async (input) => {
        const state = await local.providers.stripe.inspect(input);
        return changed ? { ...state, unitAmountCents: 13_100 } : state;
      },
    },
  };
  const orchestrator = new RunOrchestrator({ extractor: new FixtureIntentExtractor(), repository: new InMemoryDemoRunRepository(), providers, approverUserId: 'U_APPROVER', defaultRunCode: 'RUN-1' });
  await orchestrator.createRun('stale-approval', 'RUN-1', 'Launch the Pro 2027 plan at $129 per seat for new customers only. Northstar and every existing enterprise customer stay grandfathered at $99 per seat.');
  await orchestrator.createApprovalPlan('stale-approval', 'RUN-1');
  await orchestrator.approveRun('stale-approval', 'RUN-1', 'U_APPROVER', 'APPROVE RUN-1');
  changed = true;
  const result = await orchestrator.executeRecovery('stale-approval');
  assert.equal(result.currentState, 'MANUAL_REVIEW');
  assert.equal(result.sanitizedFailure?.code, 'CONFLICT');
});
