import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  listProjectAssets,
  listWorkspaceAssets,
  storeUploadedCapture,
} from '@/lib/server/services/assets';
import { resolveWorkspace } from '@/lib/server/workspace';
import { ValidationError } from '@/lib/server/errors';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { assertSameOrigin } from '@/lib/server/request-security';
import { env } from '@/lib/env';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const projectId = url.searchParams.get('projectId');
    const filters = {
      q: url.searchParams.get('q') ?? undefined,
      folderId: url.searchParams.get('folderId') ?? undefined,
      tag: url.searchParams.get('tag') ?? undefined,
    };
    const assets = projectId
      ? await listProjectAssets(user.id, projectId, filters)
      : await listWorkspaceAssets(user.id, workspace.id, filters);
    return json({ assets });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    enforceRateLimit({
      key: `upload:${user.id}`,
      limit: env.APPORA_UPLOAD_RATE_LIMIT,
      windowMs: 60 * 60 * 1000,
      message: 'Upload limit reached for this hour. Try again later.',
    });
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
    const folderIdValue = form.get('folderId');
    const folderId = typeof folderIdValue === 'string' && folderIdValue ? folderIdValue : null;
    const tagsValue = form.get('tags');
    const tags =
      typeof tagsValue === 'string'
        ? tagsValue
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean)
            .slice(0, 30)
        : [];
    const asset = await storeUploadedCapture({
      userId: user.id,
      workspaceId: workspace.id,
      projectId,
      folderId,
      tags,
      originalName: file.name,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    return json({ asset, duplicate: asset.duplicate === true }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
