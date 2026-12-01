import { resendNotification } from "@/lib/email";
import { isAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, readJsonBody } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Admin access required." }, { status: 401 });
  }
  const { id } = await context.params;
  const notificationId = Number(id);
  if (!Number.isFinite(notificationId)) {
    return Response.json({ ok: false, error: "Bad notification id." }, { status: 400 });
  }

  const result = await resendNotification(notificationId);
  if (!result.ok) return Response.json(result, { status: 422 });
  return Response.json({ ok: true });
}
