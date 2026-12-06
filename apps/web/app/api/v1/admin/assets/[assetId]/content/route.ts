import { apiErrorResponse } from '@/lib/server/api';
import { ValidationError } from '@/lib/server/errors';
import { requireAdminApi } from '@/lib/server/session';
import { readAdminAsset } from '@/lib/server/services/admin';

export const runtime = 'nodejs';

/**
 * Explicit, audited administrator access to a private capture. Workspace
 * membership is deliberately not enough to reach this route, and the request
 * must state a reason that is written to the audit trail before bytes leave
 * the server.
 */
export async function GET(request: Request, context: { params: Promise<{ assetId: string }> }) {
  try {
    const user = await requireAdminApi();
    const url = new URL(request.url);
    const reason = url.searchParams.get('reason') ?? '';
    if (reason.trim().length < 10) {
      throw new ValidationError(
        'The reason query parameter must describe why the capture is needed.',
      );
    }
    const { assetId } = await context.params;
    const asset = await readAdminAsset({
      actorId: user.id,
      actorEmail: user.email,
      assetId,
      reason,
      ipAddress: request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip'),
      userAgent: request.headers.get('user-agent'),
    });
    return new Response(new Uint8Array(asset.bytes), {
      headers: {
        'Content-Type': asset.mimeType,
        'Content-Length': String(asset.bytes.byteLength),
        'Content-Disposition': `inline; filename="${asset.originalName.replace(/["\\\r\n]/g, '_')}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Appora-Audited-Access': 'true',
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
