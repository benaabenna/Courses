import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { isAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, readJsonBody } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "adminWrite");
  if (blocked) return blocked;

  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Admin access required." }, { status: 401 });
  }
  const { id } = await context.params;
  const courseId = Number(id);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const patch: Partial<{ published: boolean; featured: boolean; bestseller: boolean }> = {};
  for (const key of ["published", "featured", "bestseller"] as const) {
    if (typeof body[key] === "boolean") patch[key] = body[key] as boolean;
  }
  if (Object.keys(patch).length === 0) {
    return Response.json({ ok: false, error: "Nothing to update." }, { status: 400 });
  }

  const [existing] = await db.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!existing) return Response.json({ ok: false, error: "Course not found." }, { status: 404 });

  const [updated] = await db.update(courses).set(patch).where(eq(courses.id, courseId)).returning();
  return Response.json({ ok: true, course: updated });
}
