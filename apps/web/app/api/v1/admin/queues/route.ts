import { apiErrorResponse, json } from '@/lib/server/api';
import { queueStatus } from '@/lib/server/queue-monitor';
import { requireAdminApi } from '@/lib/server/session';

export const runtime = 'nodejs';

export async function GET() {
  try {
    await requireAdminApi();
    return json({ queue: await queueStatus() });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
