import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  listStoreSpecifications,
  listStoreTargets,
} from '@appora/store-specs';

export const runtime = 'nodejs';

export async function GET() {
  try {
    await requireApiUser();
    return json({
      specifications: listStoreSpecifications(),
      targets: listStoreTargets(),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
