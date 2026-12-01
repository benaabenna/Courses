import type { Metadata } from "next";
import { ReturnStatus } from "@/components/checkout/ReturnStatus";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Confirming PayPal payment",
  robots: { index: false },
};

export default async function CheckoutReturnPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const order = typeof params.order === "string" ? params.order : "";

  return (
    <section className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <ReturnStatus orderCode={order} />
    </section>
  );
}
