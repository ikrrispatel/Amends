import { z } from 'zod';

export const OperationNodeSchema = z.object({
  operationId: z.string().trim().min(1).max(128),
  provider: z.string().trim().min(1).max(64),
  description: z.string().trim().min(1).max(300),
  dependencies: z.array(z.string().trim().min(1).max(128)).max(100),
  status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED', 'COMPENSATED']),
  sideEffectObserved: z.boolean().default(false),
  reversibility: z.enum(['REVERSIBLE', 'COMPENSATABLE', 'IRREVERSIBLE', 'NONE']),
  compensationAction: z.string().trim().min(1).max(128).nullable().default(null),
}).strict().refine((node) => {
  if (node.sideEffectObserved && (node.reversibility === 'REVERSIBLE' || node.reversibility === 'COMPENSATABLE')) return node.compensationAction !== null;
  return true;
}, { message: 'A reversible side effect must name a compensation action.' });

export const CompensationStepSchema = z.object({
  operationId: z.string().trim().min(1).max(128),
  compensationAction: z.string().trim().min(1).max(128),
  branch: z.string().trim().min(1).max(128),
  reason: z.string().trim().min(1).max(500),
}).strict();

export const CompensationPlanSchema = z.object({
  status: z.enum(['READY', 'ABSTAIN', 'INVALID']),
  safe: z.boolean(),
  orderedSteps: z.array(CompensationStepSchema),
  branches: z.array(z.array(z.string().trim().min(1).max(128))),
  abstentions: z.array(z.object({ operationId: z.string(), reason: z.string() }).strict()),
  cycle: z.array(z.string()).nullable(),
}).strict();

export type OperationNode = z.infer<typeof OperationNodeSchema>;
export type CompensationStep = z.infer<typeof CompensationStepSchema>;
export type CompensationPlan = z.infer<typeof CompensationPlanSchema>;

function topologicalOrder(nodes: OperationNode[]): { order: string[]; cycle: string[] | null } {
  const byId = new Map(nodes.map((node) => [node.operationId, node]));
  const indegree = new Map(nodes.map((node) => [node.operationId, node.dependencies.length]));
  const outgoing = new Map(nodes.map((node) => [node.operationId, [] as string[]]));
  for (const node of nodes) {
    for (const dependency of node.dependencies) {
      if (!byId.has(dependency)) throw new Error(`Unknown dependency ${dependency} for ${node.operationId}.`);
      outgoing.get(dependency)!.push(node.operationId);
    }
  }
  const ready = [...indegree.entries()].filter(([, count]) => count === 0).map(([id]) => id).sort();
  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift()!;
    order.push(id);
    for (const child of outgoing.get(id)!.sort()) {
      const next = indegree.get(child)! - 1;
      indegree.set(child, next);
      if (next === 0) ready.push(child);
    }
    ready.sort();
  }
  return { order, cycle: order.length === nodes.length ? null : [...indegree.entries()].filter(([, count]) => count > 0).map(([id]) => id).sort() };
}

function branchFor(operationId: string, eligible: Set<string>, byId: Map<string, OperationNode>): string {
  const candidates = [...eligible].filter((candidate) => byId.get(candidate)!.dependencies.every((dependency) => !eligible.has(dependency)));
  if (candidates.length === 0) return operationId;
  const root = candidates.find((candidate) => candidate === operationId) ?? candidates[0];
  return root;
}

/**
 * Build a reverse-topological compensation plan. Graph validation is O(V + E);
 * the final ordering is O(V log V) because stable identifiers are sorted.
 */
export function planCompensation(input: OperationNode[]): CompensationPlan {
  const nodes = input.map((node) => OperationNodeSchema.parse(node));
  const ids = new Set<string>();
  for (const node of nodes) {
    if (ids.has(node.operationId)) throw new Error(`Duplicate operation ${node.operationId}.`);
    ids.add(node.operationId);
  }
  const byId = new Map(nodes.map((node) => [node.operationId, node]));
  const { order, cycle } = topologicalOrder(nodes);
  if (cycle) return CompensationPlanSchema.parse({ status: 'INVALID', safe: false, orderedSteps: [], branches: [], abstentions: [{ operationId: cycle[0], reason: `Dependency cycle detected: ${cycle.join(', ')}.` }], cycle });

  const eligible = new Set(nodes.filter((node) => node.sideEffectObserved && (node.status === 'SUCCEEDED' || node.status === 'FAILED')).map((node) => node.operationId));
  const abstentions: Array<{ operationId: string; reason: string }> = [];
  for (const node of nodes.filter((candidate) => eligible.has(candidate.operationId))) {
    if (node.reversibility === 'IRREVERSIBLE' || node.reversibility === 'NONE') {
      abstentions.push({ operationId: node.operationId, reason: `Operation is ${node.reversibility.toLowerCase()} and requires manual intervention.` });
      eligible.delete(node.operationId);
    } else if (!node.compensationAction) {
      abstentions.push({ operationId: node.operationId, reason: 'No explicit inverse or compensating action is registered.' });
      eligible.delete(node.operationId);
    }
  }

  // A dependent side effect cannot be compensated independently when one of
  // its prerequisites is irreversible or otherwise unsafe. Keep the safe
  // independent branches explainable, but never emit an executable dependent
  // step alongside an abstention.
  const blocked = new Set(abstentions.map((entry) => entry.operationId));
  for (const operationId of order) {
    const node = byId.get(operationId)!;
    if (!eligible.has(operationId) || node.dependencies.every((dependency) => !blocked.has(dependency))) continue;
    blocked.add(operationId);
    eligible.delete(operationId);
    abstentions.push({ operationId, reason: 'A dependency requires manual intervention before this side effect can be compensated.' });
  }

  const orderedIds = order.filter((id) => eligible.has(id)).reverse();
  const steps = orderedIds.map((operationId) => {
    const node = byId.get(operationId)!;
    return CompensationStepSchema.parse({
      operationId,
      compensationAction: node.compensationAction,
      branch: branchFor(operationId, eligible, byId),
      reason: `Compensate ${node.description} after dependency-aware reverse ordering.`,
    });
  });
  const branches = [...new Set(steps.map((step) => step.branch))].map((branch) => steps.filter((step) => step.branch === branch).map((step) => step.operationId));
  return CompensationPlanSchema.parse({
    status: abstentions.length > 0 ? 'ABSTAIN' : 'READY',
    safe: abstentions.length === 0,
    orderedSteps: steps,
    branches,
    abstentions,
    cycle: null,
  });
}
