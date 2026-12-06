import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { listPublicStoreSpecifications } from '@/lib/server/services/store-specs-admin';

export const runtime = 'nodejs';

export async function GET() {
  try {
    await requireApiUser();
    const specifications = await listPublicStoreSpecifications();
    return json({
      specifications,
      targets: specifications.flatMap((specification) => specification.targets),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
