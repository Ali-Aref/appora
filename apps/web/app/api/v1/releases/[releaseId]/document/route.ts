import { saveDocumentSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { getReleaseDocument, saveReleaseDocument } from '@/lib/server/services/projects';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ releaseId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const result = await getReleaseDocument(user.id, releaseId);
    return json({
      document: result.document,
      revision: result.revision,
      updatedAt: result.updatedAt,
      release: {
        id: result.release.id,
        name: result.release.releaseName,
        version: result.release.version,
        projectId: result.release.projectId,
        projectName: result.release.projectName,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ releaseId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const input = parseBody(saveDocumentSchema, await readJson(request));
    const saved = await saveReleaseDocument({
      userId: user.id,
      releaseId,
      baseRevision: input.baseRevision,
      document: input.document,
    });
    return json({ revision: saved.revision, updatedAt: saved.updatedAt });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
