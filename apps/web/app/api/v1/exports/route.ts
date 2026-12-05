import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createExportJob, listExportJobs } from '@/lib/server/services/exports';
import { exportRequestSchema } from '@appora/export-core';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const jobs = await listExportJobs(user.id, {
      projectId: url.searchParams.get('projectId') ?? undefined,
      releaseId: url.searchParams.get('releaseId') ?? undefined,
    });
    return json({ jobs });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = parseBody(exportRequestSchema, await readJson(request));
    const job = await createExportJob(user.id, input);
    return json({ job }, { status: 202 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
