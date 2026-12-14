import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { runFailureInjectionEvaluation } from '../src/evaluation/failure-injection';

async function main() {
  const result = await runFailureInjectionEvaluation();
  const output = resolve('reports/evaluation/failure-injection.json');
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(result, null, 2));
}

void main();
