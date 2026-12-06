import { publishRequestSchema } from '@appora/publish-core';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createPublishJob, listPublishJobs } from '@/lib/server/services/publishing';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const jobs = await listPublishJobs(user.id, {
      workspaceId: url.searchParams.get('workspaceId') ?? undefined,
      projectId: url.searchParams.get('projectId') ?? undefined,
      releaseId: url.searchParams.get('releaseId') ?? undefined,
      exportJobId: url.searchParams.get('exportJobId') ?? undefined,
    });
    return json({ jobs });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = parseBody(publishRequestSchema, await readJson(request));
    const job = await createPublishJob(user, input);
    return json({ job }, { status: 202 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
