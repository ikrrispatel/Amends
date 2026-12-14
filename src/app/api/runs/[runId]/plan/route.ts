import { z } from 'zod';
import { errorResponse, enforceRateLimit, jsonResponse, runIdSchema } from '@/app/api/common';
import { getDemoRuntime, sanitizeRunSnapshot } from '@/application/demo-api';

const paramsSchema = z.object({ runId: runIdSchema() });
const bodySchema = z.object({ runCode: z.string().trim().min(1).max(128) }).strict();

export async function POST(request: Request, context: { params: Promise<{ runId: string }> }) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;
  try {
    const params = await context.params;
    const { runId } = paramsSchema.parse(params);
    const { runCode } = bodySchema.parse(await request.json());
    const record = await getDemoRuntime().orchestrator.createApprovalPlan(runId, runCode);
    return jsonResponse({ status: 'ok', run: sanitizeRunSnapshot(record) });
  } catch (error) {
    return errorResponse(400, 'PLAN_FAILED', error instanceof Error ? error.message : 'Recovery plan creation failed.');
  }
}
