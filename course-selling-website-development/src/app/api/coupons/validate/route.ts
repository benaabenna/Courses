import { findCoupon } from "@/lib/data";
import { enforceRateLimit } from "@/lib/rate-limit";
import { clampText, csrfGuard, readJsonBody } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "coupon");
  if (blocked) return blocked;

  const parsed = await readJsonBody<{ code?: string; subtotalCents?: number }>(request);
  if (!parsed) return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });
  const code = clampText(parsed.code, 32);
  const body = parsed;
  if (!code) {
    return Response.json({ ok: false, error: "Enter a coupon code." }, { status: 400 });
  }

  const coupon = await findCoupon(code);
  if (!coupon) {
    return Response.json({ ok: false, error: `“${code.toUpperCase()}” is not a valid or active code.` }, { status: 404 });
  }

  const subtotal = Math.max(0, Number(body.subtotalCents ?? 0));
  const discountCents = Math.round((subtotal * coupon.percentOff) / 100);

  return Response.json({
    ok: true,
    coupon: {
      code: coupon.code,
      percentOff: coupon.percentOff,
      label: coupon.label,
    },
    discountCents,
  });
}
