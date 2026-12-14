import { errorResponse, enforceRateLimit, jsonResponse } from '@/app/api/common';
import { FaultDemoBodySchema, getDemoRuntime } from '@/application/demo-api';

export async function POST(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  try {
    FaultDemoBodySchema.parse(await request.json());
    getDemoRuntime().injectFault();
    return jsonResponse({ status: 'ok', message: 'Synthetic TEST fault injected.' });
  } catch (error) {
    return errorResponse(400, 'FAULT_REJECTED', error instanceof Error ? error.message : 'Fault injection requires explicit permission.');
  }
}
