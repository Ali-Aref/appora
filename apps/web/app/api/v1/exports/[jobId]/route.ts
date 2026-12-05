import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { getExportJob } from '@/lib/server/services/exports';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { jobId } = await context.params;
    const job = await getExportJob(user.id, jobId);
    return json({ job });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
