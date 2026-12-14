import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileDesiredState, type DesiredState, type ObservedState } from './reconciliation';

const desired: DesiredState = {
  version: 'v1',
  resources: [
    { provider: 'stripe', resourceType: 'subscription', resourceId: 'northstar', version: 4, fields: { amount: 9900, status: 'active' } },
    { provider: 'notion', resourceType: 'policy', resourceId: 'pricing', fields: { scope: 'new_customers_only', amount: 12900 } },
  ],
  consistencyRules: [{ id: 'price-link', left: { provider: 'stripe', resourceType: 'subscription', resourceId: 'northstar', field: 'amount' }, right: { provider: 'notion', resourceType: 'policy', resourceId: 'pricing', field: 'amount' }, relation: 'NOT_EQUAL' }],
};

const observed: ObservedState = {
  version: 'v1',
  resources: [
    { provider: 'stripe', resourceType: 'subscription', resourceId: 'northstar', version: 3, fields: { amount: 12900, status: 'active' }, observedAt: '2026-12-14T00:00:00.000Z' },
    { provider: 'notion', resourceType: 'policy', resourceId: 'pricing', fields: { scope: 'all_customers', amount: 12900 }, observedAt: '2026-12-14T00:00:00.000Z' },
    { provider: 'slack', resourceType: 'message', resourceId: 'unexpected', fields: { body: 'surprise' }, observedAt: '2026-12-14T00:00:00.000Z' },
  ],
};

test('reconciliation identifies field, stale, unexpected, and cross-provider drift deterministically', () => {
  const first = reconcileDesiredState(desired, observed);
  const second = reconcileDesiredState(desired, observed);
  assert.deepEqual(first, second);
  assert.deepEqual(new Set(first.map((drift) => drift.kind)), new Set(['FIELD_MISMATCH', 'STALE_STATE', 'UNEXPECTED_RESOURCE', 'CROSS_PROVIDER_INCONSISTENCY']));
});

test('equivalence rules are applied before comparing provider representations', () => {
  const localDesired: DesiredState = { version: 'v1', resources: [{ provider: 'notion', resourceType: 'page', resourceId: 'p', fields: { scope: 'new_customers_only' } }], consistencyRules: [] };
  const localObserved: ObservedState = { version: 'v1', resources: [{ provider: 'notion', resourceType: 'page', resourceId: 'p', fields: { scope: ' New Customers Only ' }, observedAt: '2026-12-14T00:00:00.000Z' }] };
  assert.equal(reconcileDesiredState(localDesired, localObserved, { equivalenceRules: { 'notion:page:p.scope': (value) => typeof value === 'string' ? value.toLowerCase().replaceAll(' ', '_') : value } }).length, 0);
});

test('missing resources and partial execution remain explainable', () => {
  const localDesired: DesiredState = { version: 'v1', resources: [{ provider: 'stripe', resourceType: 'operation', resourceId: 'op', fields: { status: 'SUCCEEDED' } }], consistencyRules: [] };
  const missing = reconcileDesiredState(localDesired, { version: 'v1', resources: [] });
  assert.equal(missing[0].kind, 'MISSING_RESOURCE');
  const partial = reconcileDesiredState(localDesired, { version: 'v1', resources: [{ provider: 'stripe', resourceType: 'operation', resourceId: 'op', fields: { status: 'PENDING' }, executionStatus: 'FAILED', observedAt: '2026-12-14T00:00:00.000Z' }] });
  assert.equal(partial[0].kind, 'PARTIAL_EXECUTION');
});

test('resource identities cannot collide or silently overwrite one another', () => {
  const resource = { provider: 'a:b', resourceType: 'c', resourceId: 'd', fields: { state: 'ready' } };
  const colliding = { provider: 'a', resourceType: 'b:c', resourceId: 'd', fields: { state: 'ready' } };
  const observed = { ...resource, observedAt: '2026-12-14T00:00:00.000Z' };
  assert.equal(reconcileDesiredState({ version: 'v1', resources: [resource], consistencyRules: [] }, { version: 'v1', resources: [observed] }).length, 0);
  assert.equal(reconcileDesiredState({ version: 'v1', resources: [resource, colliding], consistencyRules: [] }, { version: 'v1', resources: [observed, { ...colliding, observedAt: '2026-12-14T00:00:00.000Z' }] }).length, 0);
  assert.throws(() => reconcileDesiredState({ version: 'v1', resources: [resource, { ...resource }], consistencyRules: [] }, { version: 'v1', resources: [] }), /Duplicate desired resource identity/);
});
