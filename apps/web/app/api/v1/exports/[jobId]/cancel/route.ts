import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { cancelExportJob } from '@/lib/server/services/exports';

export const runtime = 'nodejs';

export async function POST(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { jobId } = await context.params;
    const job = await cancelExportJob(user.id, jobId);
    return json({ job });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
