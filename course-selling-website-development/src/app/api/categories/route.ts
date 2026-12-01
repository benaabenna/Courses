import { listCategories } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await listCategories();
    return Response.json({ ok: true, categories: rows });
  } catch (error) {
    console.error("[inkwell] categories failed", error);
    return Response.json({ ok: false, categories: [] }, { status: 500 });
  }
}
