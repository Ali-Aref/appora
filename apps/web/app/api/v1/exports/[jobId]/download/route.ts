import { apiErrorResponse } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { readExportZip } from '@/lib/server/services/exports';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { jobId } = await context.params;
    const { bytes, filename } = await readExportZip(user.id, jobId);
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
