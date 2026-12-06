import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { assertSameOrigin } from '@/lib/server/request-security';
import { requireApiUser } from '@/lib/server/session';
import { recordAiDecision } from '@/lib/server/services/ai';
import { z } from 'zod';

export const runtime = 'nodejs';

const decisionSchema = z.object({
  workspaceId: z.string().min(1),
  feature: z.string().min(1).max(40),
  suggestionId: z.string().min(1).max(128),
  decision: z.enum(['accepted', 'rejected', 'undone']),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const parsed = decisionSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return json(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid decision.' } },
        { status: 400 },
      );
    }
    await recordAiDecision(user.id, parsed.data);
    return json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
