import { createHash } from 'node:crypto';
import { z } from 'zod';

const PayloadSchema = z.record(z.string().trim().min(1).max(128), z.union([z.string(), z.number(), z.boolean(), z.null()]));
export const AuditLedgerEventSchema = z.object({
  eventId: z.string().trim().min(1).max(128),
  runId: z.string().trim().min(1).max(128),
  sequence: z.number().int().nonnegative(),
  eventType: z.string().trim().min(1).max(128),
  occurredAt: z.string().datetime(),
  payload: PayloadSchema,
  previousHash: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  hash: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
export type AuditLedgerEvent = z.infer<typeof AuditLedgerEventSchema>;

function canonical(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
}

function eventHash(event: Omit<AuditLedgerEvent, 'hash'>): string {
  return createHash('sha256').update(canonical(event), 'utf8').digest('hex');
}

export class AuditLedger {
  constructor(private readonly events: AuditLedgerEvent[] = []) {}
  append(input: Omit<AuditLedgerEvent, 'sequence' | 'previousHash' | 'hash'>): AuditLedgerEvent {
    const previous = this.events.at(-1) ?? null;
    const event = { ...input, sequence: this.events.length, previousHash: previous?.hash ?? null };
    const parsed = AuditLedgerEventSchema.parse({ ...event, hash: eventHash(event) });
    this.events.push(parsed);
    return parsed;
  }
  list(): AuditLedgerEvent[] { return structuredClone(this.events); }
  verify(): { valid: boolean; reason?: string; index?: number } {
    for (let index = 0; index < this.events.length; index += 1) {
      const event = this.events[index];
      const previous = index === 0 ? null : this.events[index - 1].hash;
      const withoutHash = Object.fromEntries(Object.entries(event).filter(([key]) => key !== 'hash')) as Omit<AuditLedgerEvent, 'hash'>;
      if (event.sequence !== index || event.previousHash !== previous || event.hash !== eventHash(withoutHash)) return { valid: false, reason: 'Hash chain, sequence, or ordering mismatch.', index };
    }
    return { valid: true };
  }
  exportJson(): string { return JSON.stringify(this.events, null, 2); }
}
