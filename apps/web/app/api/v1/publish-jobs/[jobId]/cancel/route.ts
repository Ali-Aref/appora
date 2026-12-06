import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { cancelPublishJob } from '@/lib/server/services/publishing';

export const runtime = 'nodejs';

export async function POST(_request: Request, context: { params: Promise<{ jobId: string }> }) {
  try {
    const user = await requireApiUser();
    const { jobId } = await context.params;
    const job = await cancelPublishJob(user, jobId);
    return json({ job });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
