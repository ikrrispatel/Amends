import assert from 'node:assert/strict';
import test from 'node:test';
import { planCompensation, type OperationNode } from './compensation-planner';

const graph: OperationNode[] = [
  { operationId: 'stripe-write', provider: 'stripe', description: 'change subscription', dependencies: [], status: 'SUCCEEDED', sideEffectObserved: true, reversibility: 'COMPENSATABLE', compensationAction: 'stripe-restore' },
  { operationId: 'notion-write', provider: 'notion', description: 'change policy', dependencies: [], status: 'SUCCEEDED', sideEffectObserved: true, reversibility: 'COMPENSATABLE', compensationAction: 'notion-restore' },
  { operationId: 'receipt', provider: 'slack', description: 'post receipt', dependencies: ['stripe-write', 'notion-write'], status: 'PENDING', sideEffectObserved: false, reversibility: 'NONE', compensationAction: null },
];

test('planner reverses dependent work and preserves independent branches', () => {
  const plan = planCompensation(graph);
  assert.equal(plan.status, 'READY');
  assert.deepEqual(plan.orderedSteps.map((step) => step.operationId), ['stripe-write', 'notion-write']);
  assert.equal(plan.branches.length, 2);
});

test('planner abstains on side effects without a safe inverse', () => {
  const plan = planCompensation([{ ...graph[0], reversibility: 'IRREVERSIBLE', compensationAction: null }]);
  assert.equal(plan.safe, false);
  assert.equal(plan.status, 'ABSTAIN');
  assert.match(plan.abstentions[0].reason, /manual intervention/);
});

test('planner rejects dependency cycles without producing an executable plan', () => {
  const plan = planCompensation([
    { ...graph[0], operationId: 'a', dependencies: ['b'] },
    { ...graph[1], operationId: 'b', dependencies: ['a'] },
  ]);
  assert.equal(plan.status, 'INVALID');
  assert.equal(plan.safe, false);
  assert.deepEqual(plan.orderedSteps, []);
});
