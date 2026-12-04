import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  listProjectAssets,
  listWorkspaceAssets,
  storeUploadedCapture,
} from '@/lib/server/services/assets';
import { resolveWorkspace } from '@/lib/server/workspace';
import { ValidationError } from '@/lib/server/errors';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const projectId = url.searchParams.get('projectId');
    const assets = projectId
      ? await listProjectAssets(user.id, projectId)
      : await listWorkspaceAssets(user.id, workspace.id);
    return json({ assets });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const contentType = request.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      throw new ValidationError('Upload files as multipart/form-data.');
    }
    const form = await request.formData();
    const workspaceIdValue = form.get('workspaceId');
    const workspaceId = typeof workspaceIdValue === 'string' ? workspaceIdValue : null;
    const workspace = await resolveWorkspace(user.id, workspaceId);
    const file = form.get('file');
    if (!(file instanceof File)) {
      throw new ValidationError('Attach one PNG or JPEG file in the "file" field.');
    }
    const projectIdValue = form.get('projectId');
    const projectId = typeof projectIdValue === 'string' && projectIdValue ? projectIdValue : null;
    const asset = await storeUploadedCapture({
      userId: user.id,
      workspaceId: workspace.id,
      projectId,
      originalName: file.name,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    return json({ asset }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
