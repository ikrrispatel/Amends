import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { DurableSagaExecutor, InMemorySagaStore, type SagaOperationDefinition } from '../src/domain/durable-saga';
import { planCompensation, type OperationNode } from '../src/domain/compensation-planner';
import { reconcileDesiredState, type DesiredState, type ObservedState } from '../src/domain/reconciliation';

function percentile(samples: number[], p: number): number { const sorted = [...samples].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))]; }
function stats(samples: number[]) { return { p50Ms: Number(percentile(samples, 0.5).toFixed(4)), p95Ms: Number(percentile(samples, 0.95).toFixed(4)), p99Ms: Number(percentile(samples, 0.99).toFixed(4)), samples: samples.length }; }
function states(size: number): { desired: DesiredState; observed: ObservedState } {
  const resources = Array.from({ length: size }, (_, index) => ({ provider: 'bench', resourceType: 'item', resourceId: `item-${index}`, fields: { value: index, state: 'ready' as const } }));
  return { desired: { version: 'v1', resources, consistencyRules: [] }, observed: { version: 'v1', resources: resources.map((resource) => ({ ...resource, observedAt: '2026-12-14T00:00:00.000Z' })) } };
}

async function main() {
const comparison: Record<string, ReturnType<typeof stats>> = {};
for (const size of [10, 100, 500]) { const samples: number[] = []; const input = states(size); for (let iteration = 0; iteration < 30; iteration += 1) { const started = performance.now(); reconcileDesiredState(input.desired, input.observed); samples.push(performance.now() - started); } comparison[String(size)] = stats(samples); }

const planning: Record<string, ReturnType<typeof stats>> = {};
for (const size of [10, 50, 100]) { const samples: number[] = []; const operations: OperationNode[] = Array.from({ length: size }, (_, index) => ({ operationId: `op-${index}`, provider: 'bench', description: 'benchmark operation', dependencies: index ? [`op-${index - 1}`] : [], status: 'SUCCEEDED', sideEffectObserved: true, reversibility: 'COMPENSATABLE', compensationAction: 'restore' })); for (let iteration = 0; iteration < 30; iteration += 1) { const started = performance.now(); planCompensation(operations); samples.push(performance.now() - started); } planning[String(size)] = stats(samples); }

const definitions: SagaOperationDefinition[] = Array.from({ length: 10 }, (_, index) => ({ operationId: `op-${index}`, dependencies: index ? [`op-${index - 1}`] : [], execute: async () => ({ complete: true }) }));
const sagaSamples: number[] = [];
for (let iteration = 0; iteration < 30; iteration += 1) { const executor = new DurableSagaExecutor(new InMemorySagaStore(), definitions); executor.start(`bench-${iteration}`); const started = performance.now(); await executor.resume(`bench-${iteration}`); sagaSamples.push(performance.now() - started); }

const result = { generatedAt: new Date().toISOString(), node: process.version, workload: { comparison: [10, 100, 500], planning: [10, 50, 100], sagaOperations: 10, iterations: 30 }, comparison, planning, sagaExecution: stats(sagaSamples), limitations: ['Synthetic in-process workloads on the local host; provider network latency is excluded.', 'Percentiles describe this run only and are not production capacity claims.'] };
const output = resolve('reports/benchmarks/latest.json');
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(result, null, 2));
}

void main();
