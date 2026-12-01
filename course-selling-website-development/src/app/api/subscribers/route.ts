import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { subscribers } from "@/db/schema";
import { ensureSeeded } from "@/lib/data";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, normalizeEmail, readJsonBody } from "@/lib/security";
import { isEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "subscribe");
  if (blocked) return blocked;

  const parsed = await readJsonBody<{ email?: string }>(request);
  if (!parsed) return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });
  const email = normalizeEmail(parsed.email);

  if (!isEmail(email)) {
    return Response.json({ ok: false, error: "That does not look like an email address." }, { status: 400 });
  }

  await ensureSeeded();
  const [existing] = await db
    .select({ id: subscribers.id })
    .from(subscribers)
    .where(eq(subscribers.email, email))
    .limit(1);

  if (existing) {
    return Response.json({ ok: true, alreadySubscribed: true, message: "You are already on the list." });
  }

  await db.insert(subscribers).values({ email });
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(subscribers);

  return Response.json({
    ok: true,
    message: "You are on the list. The next dispatch goes out Tuesday.",
    count: row?.count ?? 1,
  });
}
