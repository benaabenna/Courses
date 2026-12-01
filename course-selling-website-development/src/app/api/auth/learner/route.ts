import { clearLearnerEmail, getLearnerEmail, setLearnerEmail } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, normalizeEmail, readJsonBody } from "@/lib/security";
import { isEmail } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Learner identity. There is no password in this demo: enrolments, progress and
 * certificates are keyed to the email used at checkout.
 */
export async function POST(request: Request) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "learnerLogin");
  if (blocked) return blocked;

  const parsed = await readJsonBody<{ email?: string }>(request);
  if (!parsed) return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });
  const email = normalizeEmail(parsed.email);

  if (!isEmail(email)) {
    return Response.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  }

  await setLearnerEmail(email);
  return Response.json({ ok: true, email });
}

export async function GET() {
  return Response.json({ ok: true, email: await getLearnerEmail() });
}

export async function DELETE() {
  await clearLearnerEmail();
  return Response.json({ ok: true });
}
