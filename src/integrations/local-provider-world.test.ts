import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalProviderSet } from './local-provider-world';

test('local provider world performs actual state transitions and idempotent replay', async () => {
  const { world, providers } = createLocalProviderSet({ clock: () => '2026-12-14T00:00:00.000Z' });
  const before = await providers.stripe.inspect({ provider: 'Stripe', customerAlias: 'northstar', accountMode: 'TEST' });
  assert.equal(before.unitAmountCents, 12_900);
  const result = await providers.stripe.executeAllowlistedRecovery({ runId: 'run', actionId: 'stripe', planHash: 'a'.repeat(64), idempotencyKey: 'k', approvedAt: '2026-12-14T00:00:00.000Z', customerAlias: 'northstar', accountMode: 'TEST' });
  assert.equal(result.status, 'SUCCEEDED');
  const after = await providers.stripe.verifyReread({ provider: 'Stripe', customerAlias: 'northstar', accountMode: 'TEST' });
  assert.equal(after.unitAmountCents, 9_900);
  const replay = await providers.stripe.executeAllowlistedRecovery({ runId: 'run', actionId: 'stripe', planHash: 'a'.repeat(64), idempotencyKey: 'k', approvedAt: '2026-12-14T00:00:00.000Z', customerAlias: 'northstar', accountMode: 'TEST' });
  assert.equal(replay.status, 'SKIPPED');
  assert.equal(world.snapshot().stripe.quantity, 87);
});

test('local provider world separates baseline reset from explicit fault injection', async () => {
  const { world, providers } = createLocalProviderSet({ faulted: false, clock: () => '2026-12-14T00:00:00.000Z' });
  assert.equal((await providers.stripe.inspect({ provider: 'Stripe', customerAlias: 'northstar', accountMode: 'TEST' })).unitAmountCents, 9_900);
  assert.equal((await providers.notion.inspect({ provider: 'Notion', accountMode: 'TEST', pageId: 'page_123' })).scope, 'new_customers_only');
  world.injectFault();
  assert.equal((await providers.stripe.inspect({ provider: 'Stripe', customerAlias: 'northstar', accountMode: 'TEST' })).unitAmountCents, 12_900);
  assert.equal((await providers.notion.inspect({ provider: 'Notion', accountMode: 'TEST', pageId: 'page_123' })).scope, 'all_customers');
});
