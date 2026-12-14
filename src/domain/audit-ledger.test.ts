import assert from 'node:assert/strict';
import test from 'node:test';
import { AuditLedger } from './audit-ledger';

test('audit ledger links events and verifies export', () => {
  const ledger = new AuditLedger();
  ledger.append({ eventId: 'one', runId: 'run-1', eventType: 'INTENT', occurredAt: '2026-12-14T00:00:00.000Z', payload: { source: 'slack' } });
  ledger.append({ eventId: 'two', runId: 'run-1', eventType: 'DRIFT', occurredAt: '2026-12-14T00:00:01.000Z', payload: { count: 2 } });
  assert.deepEqual(ledger.verify(), { valid: true });
  assert.match(ledger.exportJson(), /DRIFT/);
});

test('audit verification detects modified records', () => {
  const ledger = new AuditLedger();
  ledger.append({ eventId: 'one', runId: 'run-1', eventType: 'INTENT', occurredAt: '2026-12-14T00:00:00.000Z', payload: { source: 'slack' } });
  const events = ledger.list();
  events[0].payload.source = 'tampered';
  const tampered = new AuditLedger(events);
  assert.equal(tampered.verify().valid, false);
});
