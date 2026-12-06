import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { importLocalProject, type ImportLocalProjectInput } from '@/lib/server/services/projects';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const result = await importLocalProject(
      user.id,
      (await readJson(request)) as ImportLocalProjectInput,
    );
    return json(result, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
