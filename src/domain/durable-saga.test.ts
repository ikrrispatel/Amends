import assert from 'node:assert/strict';
import test from 'node:test';
import { DurableSagaExecutor, InMemorySagaStore, SqliteSagaStore, type SagaOperationDefinition } from './durable-saga';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

function definitions(calls: string[], crash = false): SagaOperationDefinition[] {
  return [
    { operationId: 'first', dependencies: [], execute: async (context) => { calls.push(`first:${context.idempotencyKey}`); return { done: true }; }, compensate: async () => ({ undone: true }) },
    { operationId: 'second', dependencies: ['first'], execute: async (context) => { calls.push(`second:${context.idempotencyKey}`); if (crash) throw new Error('simulated process interruption'); return { done: true }; }, compensate: async () => ({ undone: true }) },
  ];
}

test('saga checkpoints each operation and resumes a failed run', async () => {
  const calls: string[] = [];
  const store = new InMemorySagaStore();
  const executor = new DurableSagaExecutor(store, definitions(calls, true));
  executor.start('saga-1');
  const failed = await executor.resume('saga-1');
  assert.equal(failed.status, 'FAILED');
  assert.equal(failed.operations[0].status, 'SUCCEEDED');
  assert.equal(failed.operations[1].status, 'FAILED');

  const resumedCalls: string[] = [];
  const resumed = new DurableSagaExecutor(store, definitions(resumedCalls, false));
  const completed = await resumed.resume('saga-1');
  assert.equal(completed.status, 'COMPLETED');
  assert.equal(completed.operations.every((operation) => operation.status === 'SUCCEEDED'), true);
  assert.equal(resumedCalls.length, 1);
});

test('sqlite saga records survive reopening', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'amends-saga-'));
  const filename = join(directory, 'saga.sqlite');
  const firstStore = new SqliteSagaStore(filename);
  const calls: string[] = [];
  new DurableSagaExecutor(firstStore, definitions(calls)).start('persistent');
  firstStore.close();
  const secondStore = new SqliteSagaStore(filename);
  assert.equal(secondStore.get('persistent')?.operations.length, 2);
  secondStore.close();
  rmSync(directory, { recursive: true, force: true });
});

test('compensation returns manual intervention when no inverse exists', async () => {
  const store = new InMemorySagaStore();
  const executor = new DurableSagaExecutor(store, [{ operationId: 'unsafe', dependencies: [], execute: async () => ({ done: true }) }]);
  executor.start('unsafe-saga');
  await executor.resume('unsafe-saga');
  assert.equal((await executor.compensate('unsafe-saga')).status, 'MANUAL_INTERVENTION');
});

test('failed provider result is not checkpointed as success and compensation uses a distinct key', async () => {
  const failedStore = new InMemorySagaStore();
  const failedExecutor = new DurableSagaExecutor(failedStore, [{
    operationId: 'write',
    dependencies: [],
    execute: async () => ({ status: 'FAILED' }),
  }]);
  failedExecutor.start('failed-result');
  assert.equal((await failedExecutor.resume('failed-result')).status, 'FAILED');
  const record = failedStore.get('failed-result');
  assert.equal(record?.operations[0].status, 'FAILED');

  const calls: string[] = [];
  const store = new InMemorySagaStore();
  const executor = new DurableSagaExecutor(store, [{
    operationId: 'write',
    dependencies: [],
    execute: async (context) => { calls.push(`execute:${context.idempotencyKey}`); return { done: true }; },
    compensate: async (context) => { calls.push(`compensate:${context.idempotencyKey}`); return { undone: true }; },
  }]);
  executor.start('compensation-key');
  assert.equal((await executor.resume('compensation-key')).status, 'COMPLETED');
  const completed = store.get('compensation-key');
  assert.equal(completed?.operations[0].status, 'SUCCEEDED');
  assert.notEqual(completed?.operations[0].idempotencyKey, completed?.operations[0].compensationIdempotencyKey);
  assert.equal((await executor.compensate('compensation-key')).status, 'COMPLETED');
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0].split(':')[1], calls[1].split(':')[1]);
});
