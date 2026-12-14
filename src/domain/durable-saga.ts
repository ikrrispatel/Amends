import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { z } from 'zod';

export const SagaOperationStatusSchema = z.enum(['PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'COMPENSATED']);
export const SagaStatusSchema = z.enum(['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'COMPENSATING', 'MANUAL_INTERVENTION']);

export const SagaOperationRecordSchema = z.object({
  operationId: z.string().trim().min(1).max(128),
  dependencies: z.array(z.string().trim().min(1).max(128)).max(100),
  status: SagaOperationStatusSchema,
  idempotencyKey: z.string().regex(/^[a-f0-9]{64}$/),
  compensationIdempotencyKey: z.string().regex(/^[a-f0-9]{64}$/),
  attempts: z.number().int().nonnegative().max(10),
  result: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).nullable(),
  failure: z.string().trim().max(500).nullable(),
}).strict();

export const SagaRecordSchema = z.object({
  sagaId: z.string().trim().min(1).max(128),
  status: SagaStatusSchema,
  operations: z.array(SagaOperationRecordSchema).min(1).max(500),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
}).strict();

export type SagaOperationRecord = z.infer<typeof SagaOperationRecordSchema>;
export type SagaRecord = z.infer<typeof SagaRecordSchema>;
export type EffectResult = Record<string, string | number | boolean | null>;
export type SagaOperationDefinition = {
  operationId: string;
  dependencies: string[];
  execute: (context: { sagaId: string; operationId: string; idempotencyKey: string }) => Promise<EffectResult>;
  compensate?: (context: { sagaId: string; operationId: string; idempotencyKey: string }) => Promise<EffectResult>;
};

export interface SagaStore {
  create(record: SagaRecord): SagaRecord;
  get(sagaId: string): SagaRecord | undefined;
  save(record: SagaRecord): SagaRecord;
  list(): SagaRecord[];
}

function key(sagaId: string, operationId: string): string {
  return createHash('sha256').update(`${sagaId}:${operationId}`).digest('hex');
}

function compensationKey(sagaId: string, operationId: string): string {
  return createHash('sha256').update(`${sagaId}:${operationId}:compensation`).digest('hex');
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class InMemorySagaStore implements SagaStore {
  private readonly records = new Map<string, SagaRecord>();
  create(record: SagaRecord): SagaRecord {
    const parsed = SagaRecordSchema.parse(record);
    if (this.records.has(parsed.sagaId)) throw new Error(`Duplicate saga ${parsed.sagaId}.`);
    this.records.set(parsed.sagaId, clone(parsed));
    return clone(parsed);
  }
  get(sagaId: string): SagaRecord | undefined { const record = this.records.get(sagaId); return record ? clone(record) : undefined; }
  save(record: SagaRecord): SagaRecord { const parsed = SagaRecordSchema.parse(record); this.records.set(parsed.sagaId, clone(parsed)); return clone(parsed); }
  list(): SagaRecord[] { return [...this.records.values()].map(clone); }
}

export class SqliteSagaStore implements SagaStore {
  private readonly db: Database.Database;
  constructor(filename = process.env.AMENDS_DATABASE_PATH ?? './data/amends.sqlite') {
    if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
    this.db = new Database(filename, { timeout: 30_000 });
    this.db.pragma('busy_timeout = 30000');
    this.db.pragma('journal_mode = WAL');
    this.db.exec('CREATE TABLE IF NOT EXISTS amends_sagas (saga_id TEXT PRIMARY KEY, record_json TEXT NOT NULL, updated_at TEXT NOT NULL)');
  }
  create(record: SagaRecord): SagaRecord {
    const parsed = SagaRecordSchema.parse(record);
    try { this.db.prepare('INSERT INTO amends_sagas (saga_id, record_json, updated_at) VALUES (?, ?, ?)').run(parsed.sagaId, JSON.stringify(parsed), parsed.updatedAt); }
    catch { throw new Error(`Duplicate saga ${parsed.sagaId}.`); }
    return this.get(parsed.sagaId)!;
  }
  get(sagaId: string): SagaRecord | undefined { const row = this.db.prepare('SELECT record_json FROM amends_sagas WHERE saga_id = ?').get(sagaId) as { record_json: string } | undefined; return row ? SagaRecordSchema.parse(JSON.parse(row.record_json)) : undefined; }
  save(record: SagaRecord): SagaRecord { const parsed = SagaRecordSchema.parse(record); this.db.prepare('INSERT INTO amends_sagas (saga_id, record_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(saga_id) DO UPDATE SET record_json = excluded.record_json, updated_at = excluded.updated_at').run(parsed.sagaId, JSON.stringify(parsed), parsed.updatedAt); return this.get(parsed.sagaId)!; }
  list(): SagaRecord[] { return (this.db.prepare('SELECT record_json FROM amends_sagas ORDER BY saga_id').all() as Array<{ record_json: string }>).map((row) => SagaRecordSchema.parse(JSON.parse(row.record_json))); }
  close(): void { this.db.close(); }
}

function topological(definitions: SagaOperationDefinition[]): string[] {
  const byId = new Map(definitions.map((definition) => [definition.operationId, definition]));
  const indegree = new Map(definitions.map((definition) => [definition.operationId, definition.dependencies.length]));
  const outgoing = new Map(definitions.map((definition) => [definition.operationId, [] as string[]]));
  for (const definition of definitions) for (const dependency of definition.dependencies) {
    if (!byId.has(dependency)) throw new Error(`Unknown saga dependency ${dependency}.`);
    outgoing.get(dependency)!.push(definition.operationId);
  }
  const ready = [...indegree.entries()].filter(([, count]) => count === 0).map(([id]) => id).sort();
  const result: string[] = [];
  while (ready.length) { const id = ready.shift()!; result.push(id); for (const child of outgoing.get(id)!.sort()) { const next = indegree.get(child)! - 1; indegree.set(child, next); if (next === 0) ready.push(child); } ready.sort(); }
  if (result.length !== definitions.length) throw new Error('Saga dependency cycle detected.');
  return result;
}

export class DurableSagaExecutor {
  private readonly byId: Map<string, SagaOperationDefinition>;
  private readonly order: string[];
  constructor(private readonly store: SagaStore, definitions: SagaOperationDefinition[]) {
    this.byId = new Map(definitions.map((definition) => [definition.operationId, definition]));
    if (this.byId.size !== definitions.length) throw new Error('Duplicate saga operation.');
    this.order = topological(definitions);
  }

  start(sagaId: string): SagaRecord {
    const now = new Date().toISOString();
    return this.store.create(SagaRecordSchema.parse({
      sagaId, status: 'PENDING', createdAt: now, updatedAt: now,
      operations: this.order.map((operationId) => ({ operationId, dependencies: this.byId.get(operationId)!.dependencies, status: 'PENDING', idempotencyKey: key(sagaId, operationId), compensationIdempotencyKey: compensationKey(sagaId, operationId), attempts: 0, result: null, failure: null })),
    }));
  }

  async resume(sagaId: string): Promise<SagaRecord> {
    let record = this.store.get(sagaId);
    if (!record) throw new Error(`Unknown saga ${sagaId}.`);
    record = this.store.save({ ...record, status: 'RUNNING', updatedAt: new Date().toISOString(), operations: record.operations.map((operation) => operation.status === 'RUNNING' ? { ...operation, status: 'PENDING' } : operation) });
    for (const operationId of this.order) {
      const operation = record.operations.find((candidate) => candidate.operationId === operationId)!;
      if (operation.status === 'SUCCEEDED' || operation.status === 'COMPENSATED') continue;
      const next = { ...operation, status: 'RUNNING' as const, attempts: operation.attempts + 1, failure: null };
      record = this.store.save({ ...record, status: 'RUNNING', updatedAt: new Date().toISOString(), operations: record.operations.map((candidate) => candidate.operationId === operationId ? next : candidate) });
      try {
        const result = await this.byId.get(operationId)!.execute({ sagaId, operationId, idempotencyKey: operation.idempotencyKey });
        if (typeof result.status === 'string' && result.status === 'FAILED') throw new Error('Provider returned a failed result.');
        record = this.store.save({ ...record, status: 'RUNNING', updatedAt: new Date().toISOString(), operations: record.operations.map((candidate) => candidate.operationId === operationId ? { ...next, status: 'SUCCEEDED' as const, result } : candidate) });
      } catch (error) {
        record = this.store.save({ ...record, status: 'FAILED', updatedAt: new Date().toISOString(), operations: record.operations.map((candidate) => candidate.operationId === operationId ? { ...next, status: 'FAILED' as const, failure: error instanceof Error ? error.message.slice(0, 500) : 'Unknown failure' } : candidate) });
        return record;
      }
    }
    return this.store.save({ ...record, status: 'COMPLETED', updatedAt: new Date().toISOString() });
  }

  async compensate(sagaId: string): Promise<SagaRecord> {
    let record = this.store.get(sagaId);
    if (!record) throw new Error(`Unknown saga ${sagaId}.`);
    record = this.store.save({ ...record, status: 'COMPENSATING', updatedAt: new Date().toISOString() });
    for (const operation of [...record.operations].reverse()) {
      if (operation.status !== 'SUCCEEDED') continue;
      const definition = this.byId.get(operation.operationId)!;
      if (!definition.compensate) return this.store.save({ ...record, status: 'MANUAL_INTERVENTION', updatedAt: new Date().toISOString() });
      try {
        const result = await definition.compensate({ sagaId, operationId: operation.operationId, idempotencyKey: operation.compensationIdempotencyKey });
        if (typeof result.status === 'string' && result.status === 'FAILED') throw new Error('Compensation returned a failed result.');
        record = this.store.save({ ...record, status: 'COMPENSATING', updatedAt: new Date().toISOString(), operations: record.operations.map((candidate) => candidate.operationId === operation.operationId ? { ...candidate, status: 'COMPENSATED' as const, result } : candidate) });
      } catch (error) {
        return this.store.save({ ...record, status: 'MANUAL_INTERVENTION', updatedAt: new Date().toISOString(), operations: record.operations.map((candidate) => candidate.operationId === operation.operationId ? { ...candidate, failure: error instanceof Error ? error.message.slice(0, 500) : 'Unknown compensation failure' } : candidate) });
      }
    }
    return this.store.save({ ...record, status: 'COMPLETED', updatedAt: new Date().toISOString() });
  }
}
