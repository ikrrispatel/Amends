import { z } from 'zod';

import { errorResponse, enforceRateLimit, jsonResponse, routeFailureResponse, runIdSchema } from '@/app/api/common';
import { ApproveRunBodySchema, getDemoRuntime, localReviewerToken, sanitizeRunSnapshot } from '@/application/demo-api';

const runIdParamSchema = z.object({
  runId: runIdSchema(),
});

export async function POST(request: Request, context: { params: Promise<{ runId: string }> }) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  const expectedReviewerToken = process.env.AMENDS_REVIEWER_TOKEN ?? (process.env.NODE_ENV === 'production' ? '' : localReviewerToken());
  if (!expectedReviewerToken || request.headers.get('x-amends-reviewer-token') !== expectedReviewerToken) {
    return errorResponse(401, 'APPROVER_AUTH_REQUIRED', 'A configured reviewer token is required for approval.');
  }

  try {
    const params = await context.params;
    const { runId } = runIdParamSchema.parse(params);
    const body = await request.json();
    const parsed = ApproveRunBodySchema.parse(body);
    const runtime = getDemoRuntime();

    const current = await runtime.repository.get(runId);
    if (current && current.currentState !== 'APPROVAL_PENDING') {
      await runtime.orchestrator.createApprovalPlan(runId, parsed.runCode);
    }

    const record = await runtime.orchestrator.approveRun(runId, parsed.runCode, runtime.approverUserId, parsed.approvalMessage);
    if (record.currentState === 'APPROVAL_DENIED' || record.currentState === 'PLAN_EXPIRED' || record.currentState === 'MANUAL_REVIEW') {
      return routeFailureResponse(record, 'APPROVAL_FAILED');
    }

    return jsonResponse({
      status: 'ok',
      run: sanitizeRunSnapshot(record),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Approval failed';
    return errorResponse(400, 'APPROVAL_FAILED', message);
  }
}
