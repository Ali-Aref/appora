import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { getPublishJob } from '@/lib/server/services/publishing';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ jobId: string }> }) {
  try {
    const user = await requireApiUser();
    const { jobId } = await context.params;
    const job = await getPublishJob(user.id, jobId);
    return json({ job });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
