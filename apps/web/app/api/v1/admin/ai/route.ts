import { apiErrorResponse, json } from '@/lib/server/api';
import { requireAdminApi } from '@/lib/server/session';
import { adminAiUsage, aiStatus } from '@/lib/server/services/ai';

export const runtime = 'nodejs';

export async function GET() {
  try {
    await requireAdminApi();
    return json({ status: aiStatus(), usage: await adminAiUsage() });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
