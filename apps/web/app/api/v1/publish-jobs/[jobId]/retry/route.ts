import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { retryPublishJob } from '@/lib/server/services/publishing';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(_request: Request, context: { params: Promise<{ jobId: string }> }) {
  try {
    const user = await requireApiUser();
    const { jobId } = await context.params;
    const job = await retryPublishJob(user, jobId);
    return json({ job }, { status: 202 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
