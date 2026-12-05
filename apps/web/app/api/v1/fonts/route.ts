import { apiErrorResponse, json } from '@/lib/server/api';
import { ValidationError } from '@/lib/server/errors';
import { requireApiUser } from '@/lib/server/session';
import { listWorkspaceFonts, storeFont } from '@/lib/server/services/fonts';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const fonts = await listWorkspaceFonts(user.id, workspace.id);
    return json({ fonts });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const contentType = request.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      throw new ValidationError('Upload fonts as multipart/form-data.');
    }
    const form = await request.formData();
    const workspaceIdValue = form.get('workspaceId');
    const workspace = await resolveWorkspace(
      user.id,
      typeof workspaceIdValue === 'string' ? workspaceIdValue : null,
    );
    const file = form.get('file');
    if (!(file instanceof File)) {
      throw new ValidationError('Attach a WOFF2, WOFF, TTF or OTF file in the "file" field.');
    }
    const font = await storeFont({
      userId: user.id,
      workspaceId: workspace.id,
      bytes: Buffer.from(await file.arrayBuffer()),
      meta: {
        family: String(form.get('family') ?? '').trim(),
        weight: Number(form.get('weight') ?? 400),
        style: form.get('style') === 'italic' ? 'italic' : 'normal',
        license: String(form.get('license') ?? '').trim(),
        licenseAcknowledged:
          form.get('licenseAcknowledged') === 'true' || form.get('licenseAcknowledged') === 'on',
      },
    });
    return json({ font }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
