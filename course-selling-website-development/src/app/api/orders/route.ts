import { createDemoOrder, findCoupon, getCoursesByIds } from "@/lib/data";
import { enforceRateLimit } from "@/lib/rate-limit";
import { clampText, csrfGuard, normalizeEmail, readJsonBody } from "@/lib/security";
import { isEmail, setLearnerEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Demo checkout endpoint. Used when PayPal credentials are not configured —
 * it performs the same database writes (order, order items, enrolments,
 * notification outbox) without contacting a payment provider.
 */
export async function POST(request: Request) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "checkout");
  if (blocked) return blocked;

  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed) return Response.json({ ok: false, errors: ["Malformed or oversized request."] }, { status: 400 });

  const body = parsed as {
    name?: string;
    email?: string;
    courseIds?: number[];
    couponCode?: string | null;
    card?: { number?: string; expiry?: string; cvc?: string; zip?: string };
  };

  const name = clampText(body.name, 120);
  const email = normalizeEmail(body.email);
  const courseIds = [...new Set((body.courseIds ?? []).map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 40);

  const errors: string[] = [];
  if (name.length < 2) errors.push("Enter the name that should appear on the certificate.");
  if (!isEmail(email)) errors.push("Enter a valid email address — your enrolments are tied to it.");
  if (courseIds.length === 0) errors.push("Your cart is empty.");

  const cardNumber = String(body.card?.number ?? "").replace(/\D/g, "").slice(0, 19);
  if (cardNumber.length < 12) errors.push("Card number looks too short.");
  if (!/^\d{2}\s*\/\s*\d{2}$/.test((body.card?.expiry ?? "").trim())) errors.push("Use MM/YY for the expiry date.");
  if (!/^\d{3,4}$/.test((body.card?.cvc ?? "").trim())) errors.push("CVC must be 3 or 4 digits.");

  if (errors.length > 0) return Response.json({ ok: false, errors }, { status: 400 });

  const lines = await getCoursesByIds(courseIds);
  if (lines.length !== courseIds.length) {
    return Response.json({ ok: false, errors: ["One of the courses in your cart is no longer available."] }, { status: 409 });
  }

  const coupon = body.couponCode ? await findCoupon(body.couponCode) : null;
  const { order } = await createDemoOrder({
    name,
    email,
    coupon: coupon ? { code: coupon.code, percentOff: coupon.percentOff } : null,
    lines: lines.map((line) => ({ courseId: line.id, priceCents: line.priceCents, title: line.title })),
  });

  await setLearnerEmail(email);
  return Response.json({ ok: true, orderCode: order.code, email, provider: "demo" });
}
