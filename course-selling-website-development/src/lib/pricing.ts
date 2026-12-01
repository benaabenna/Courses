/**
 * Single source of truth for cart maths, shared by the browser (display) and
 * the server (charging). The server recomputes every total from database
 * prices — the client copy exists only so the UI can never disagree with what
 * is actually charged.
 */

export type CouponLike = { code: string; percentOff: number; label?: string } | null;

export type BundleTier = { minCourses: number; percentOff: number; label: string };

/** Automatic multi-course discount. Applies without a code. */
export const BUNDLE_TIERS: BundleTier[] = [
  { minCourses: 3, percentOff: 25, label: "3+ course bundle" },
  { minCourses: 2, percentOff: 10, label: "2 course bundle" },
];

export type CartPricing = {
  itemCount: number;
  subtotalCents: number;
  bundlePercent: number;
  bundleLabel: string | null;
  bundleDiscountCents: number;
  couponPercent: number;
  couponCode: string | null;
  couponDiscountCents: number;
  /** whichever discount is larger — they do not stack */
  appliedPercent: number;
  appliedSource: "bundle" | "coupon" | "none";
  appliedLabel: string | null;
  discountCents: number;
  totalCents: number;
  /** progress toward the next, better bundle tier */
  nextTier: { coursesNeeded: number; percentOff: number } | null;
};

export function bundleTierFor(itemCount: number): BundleTier | null {
  return BUNDLE_TIERS.find((tier) => itemCount >= tier.minCourses) ?? null;
}

function nextTierFor(itemCount: number) {
  const better = [...BUNDLE_TIERS]
    .sort((a, b) => a.minCourses - b.minCourses)
    .find((tier) => tier.minCourses > itemCount);
  if (!better) return null;
  return { coursesNeeded: better.minCourses - itemCount, percentOff: better.percentOff };
}

export function computeCartPricing(pricesCents: number[], coupon: CouponLike = null): CartPricing {
  const prices = pricesCents.filter((value) => Number.isFinite(value) && value >= 0);
  const itemCount = prices.length;
  const subtotalCents = prices.reduce((sum, value) => sum + value, 0);

  const tier = bundleTierFor(itemCount);
  const bundlePercent = tier?.percentOff ?? 0;
  const bundleDiscountCents = Math.round((subtotalCents * bundlePercent) / 100);

  const couponPercent = coupon ? Math.max(0, Math.min(90, coupon.percentOff)) : 0;
  const couponDiscountCents = Math.round((subtotalCents * couponPercent) / 100);

  // Best-of, never stacked: the buyer always gets the larger single discount.
  const useCoupon = couponDiscountCents > bundleDiscountCents;
  const discountCents = Math.max(bundleDiscountCents, couponDiscountCents);

  return {
    itemCount,
    subtotalCents,
    bundlePercent,
    bundleLabel: tier?.label ?? null,
    bundleDiscountCents,
    couponPercent,
    couponCode: coupon?.code ?? null,
    couponDiscountCents,
    appliedPercent: useCoupon ? couponPercent : bundlePercent,
    appliedSource: discountCents === 0 ? "none" : useCoupon ? "coupon" : "bundle",
    appliedLabel:
      discountCents === 0 ? null : useCoupon ? `${coupon?.code} · ${couponPercent}% off` : tier?.label ?? null,
    discountCents,
    totalCents: Math.max(0, subtotalCents - discountCents),
    nextTier: nextTierFor(itemCount),
  };
}
