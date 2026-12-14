import { z } from 'zod';

const ScalarSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const FieldMapSchema = z.record(z.string().trim().min(1).max(128), ScalarSchema);

export const ResourceIdentitySchema = z.object({
  provider: z.string().trim().min(1).max(64),
  resourceType: z.string().trim().min(1).max(64),
  resourceId: z.string().trim().min(1).max(255),
}).strict();

export const DesiredResourceSchema = ResourceIdentitySchema.extend({
  version: z.number().int().nonnegative().optional(),
  fields: FieldMapSchema,
}).strict();

export const ObservedResourceSchema = DesiredResourceSchema.extend({
  observedAt: z.string().datetime(),
  executionStatus: z.enum(['PENDING', 'SUCCEEDED', 'FAILED']).optional(),
}).strict();

export const ConsistencyRuleSchema = z.object({
  id: z.string().trim().min(1).max(128),
  left: ResourceIdentitySchema.extend({ field: z.string().trim().min(1).max(128) }).strict(),
  right: ResourceIdentitySchema.extend({ field: z.string().trim().min(1).max(128) }).strict(),
  relation: z.enum(['EQUAL', 'NOT_EQUAL']),
}).strict();

export const DesiredStateSchema = z.object({
  version: z.literal('v1'),
  resources: z.array(DesiredResourceSchema).max(500),
  consistencyRules: z.array(ConsistencyRuleSchema).max(500).default([]),
}).strict();

export const ObservedStateSchema = z.object({
  version: z.literal('v1'),
  resources: z.array(ObservedResourceSchema).max(500),
}).strict();

export const DriftSchema = z.object({
  kind: z.enum([
    'MISSING_RESOURCE',
    'UNEXPECTED_RESOURCE',
    'FIELD_MISMATCH',
    'STALE_STATE',
    'VERSION_CONFLICT',
    'PARTIAL_EXECUTION',
    'CROSS_PROVIDER_INCONSISTENCY',
  ]),
  resource: ResourceIdentitySchema,
  field: z.string().trim().min(1).max(128).nullable(),
  expected: ScalarSchema.nullable(),
  actual: ScalarSchema.nullable(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  explanation: z.string().trim().min(1).max(500),
}).strict();

export type Scalar = z.infer<typeof ScalarSchema>;
export type ResourceIdentity = z.infer<typeof ResourceIdentitySchema>;
export type DesiredResource = z.infer<typeof DesiredResourceSchema>;
export type ObservedResource = z.infer<typeof ObservedResourceSchema>;
export type DesiredState = z.infer<typeof DesiredStateSchema>;
export type ObservedState = z.infer<typeof ObservedStateSchema>;
export type ConsistencyRule = z.infer<typeof ConsistencyRuleSchema>;
export type Drift = z.infer<typeof DriftSchema>;

export type EquivalenceRule = (value: Scalar) => Scalar;

export type ReconciliationOptions = {
  equivalenceRules?: Record<string, EquivalenceRule>;
};

function resourceKey(resource: ResourceIdentity): string {
  return JSON.stringify([resource.provider, resource.resourceType, resource.resourceId]);
}

function identityOf(resource: DesiredResource | ObservedResource): ResourceIdentity {
  return { provider: resource.provider, resourceType: resource.resourceType, resourceId: resource.resourceId };
}

function fieldKey(resource: ResourceIdentity, field: string): string {
  return `${resource.provider}:${resource.resourceType}:${resource.resourceId}.${field}`;
}

function indexResources<T extends DesiredResource | ObservedResource>(resources: T[], label: string): Map<string, T> {
  const indexed = new Map<string, T>();
  for (const resource of resources) {
    const key = resourceKey(resource);
    if (indexed.has(key)) throw new Error(`Duplicate ${label} resource identity rejected.`);
    indexed.set(key, resource);
  }
  return indexed;
}

function normalize(value: Scalar, rule?: EquivalenceRule): Scalar {
  const normalized = typeof value === 'string' ? value.trim() : value;
  return rule ? rule(normalized) : normalized;
}

function severity(kind: Drift['kind']): Drift['severity'] {
  if (kind === 'UNEXPECTED_RESOURCE' || kind === 'VERSION_CONFLICT') return 'HIGH';
  if (kind === 'MISSING_RESOURCE' || kind === 'PARTIAL_EXECUTION') return 'HIGH';
  return 'MEDIUM';
}

function drift(input: Omit<Drift, 'severity'>): Drift {
  return DriftSchema.parse({ ...input, severity: severity(input.kind) });
}

/**
 * Compare canonical desired and observed resources in O(D + O + F + R) time:
 * maps make identity lookup linear, and only fields present on either side are
 * compared. The returned order is stable by identity, then field, then rule.
 */
export function reconcileDesiredState(
  desiredInput: DesiredState,
  observedInput: ObservedState,
  options: ReconciliationOptions = {},
): Drift[] {
  const desired = DesiredStateSchema.parse(desiredInput);
  const observed = ObservedStateSchema.parse(observedInput);
  const desiredByKey = indexResources(desired.resources, 'desired');
  const observedByKey = indexResources(observed.resources, 'observed');
  const drifts: Drift[] = [];

  for (const [key, expected] of desiredByKey) {
    const actual = observedByKey.get(key);
    if (!actual) {
      drifts.push(drift({
        kind: 'MISSING_RESOURCE', resource: identityOf(expected), field: null, expected: 'present', actual: null,
        explanation: `Desired resource ${key} was not present in the observed snapshot.`,
      }));
      continue;
    }

    if (expected.version !== undefined && actual.version !== undefined) {
      if (actual.version < expected.version) {
        drifts.push(drift({
          kind: 'STALE_STATE', resource: identityOf(expected), field: 'version', expected: expected.version, actual: actual.version,
          explanation: `Observed version ${actual.version} is older than desired version ${expected.version}.`,
        }));
      } else if (actual.version > expected.version) {
        drifts.push(drift({
          kind: 'VERSION_CONFLICT', resource: identityOf(expected), field: 'version', expected: expected.version, actual: actual.version,
          explanation: `Observed version ${actual.version} is newer than the desired version ${expected.version}; review before compensating.`,
        }));
      }
    }

    const fields = [...new Set([...Object.keys(expected.fields), ...Object.keys(actual.fields)])].sort();
    for (const field of fields) {
      const rule = options.equivalenceRules?.[fieldKey(expected, field)];
      const expectedValue = normalize(expected.fields[field] ?? null, rule);
      const actualValue = normalize(actual.fields[field] ?? null, rule);
      if (expectedValue !== actualValue) {
        const partial = expected.fields[field] === 'SUCCEEDED' && actual.executionStatus === 'FAILED';
        drifts.push(drift({
          kind: partial ? 'PARTIAL_EXECUTION' : 'FIELD_MISMATCH',
          resource: identityOf(expected),
          field,
          expected: expectedValue,
          actual: actualValue,
          explanation: partial
            ? `The desired operation completed in another system but the observed provider reports failure.`
            : `Field ${field} differs after provider-specific normalization.`,
        }));
      }
    }
  }

  for (const [key, actual] of observedByKey) {
    if (!desiredByKey.has(key)) {
      drifts.push(drift({
        kind: 'UNEXPECTED_RESOURCE', resource: identityOf(actual), field: null, expected: null, actual: 'present',
        explanation: `Observed resource ${key} is not part of the desired state.`,
      }));
    }
  }

  const valueAt = (identity: ResourceIdentity, field: string): Scalar | undefined => {
    const actual = observedByKey.get(resourceKey(identity));
    return actual?.fields[field];
  };
  for (const rule of desired.consistencyRules) {
    const left = valueAt(rule.left, rule.left.field);
    const right = valueAt(rule.right, rule.right.field);
    const matches = rule.relation === 'EQUAL' ? left === right : left !== right;
    if (!matches) {
      drifts.push(drift({
        kind: 'CROSS_PROVIDER_INCONSISTENCY', resource: { provider: rule.left.provider, resourceType: rule.left.resourceType, resourceId: rule.left.resourceId }, field: rule.left.field, expected: left ?? null, actual: right ?? null,
        explanation: `Consistency rule ${rule.id} requires ${rule.left.provider}.${rule.left.field} ${rule.relation.toLowerCase()} ${rule.right.provider}.${rule.right.field}.`,
      }));
    }
  }

  return drifts.sort((left, right) => {
    const a = `${resourceKey(left.resource)}:${left.field ?? ''}:${left.kind}`;
    const b = `${resourceKey(right.resource)}:${right.field ?? ''}:${right.kind}`;
    return a.localeCompare(b);
  });
}

export function canonicalizeState(resources: Array<DesiredResource | ObservedResource>): Array<DesiredResource | ObservedResource> {
  return [...resources]
    .map((resource) => ({
      ...resource,
      fields: Object.fromEntries(Object.entries(resource.fields).sort(([a], [b]) => a.localeCompare(b))),
    }))
    .sort((a, b) => resourceKey(a).localeCompare(resourceKey(b)));
}
