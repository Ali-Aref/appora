import { apiErrorResponse } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { readFontBytes } from '@/lib/server/services/fonts';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ fontId: string }> }) {
  try {
    const user = await requireApiUser();
    const { fontId } = await context.params;
    const font = await readFontBytes(user.id, fontId);
    return new Response(new Uint8Array(font.bytes), {
      headers: {
        'Content-Type': font.mimeType,
        'Content-Length': String(font.bytes.byteLength),
        'Content-Disposition': `inline; filename="${font.family.replace(/["\\\r\n]/g, '_')}"`,
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
