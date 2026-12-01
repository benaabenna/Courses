import { clearAdminSession, isDefaultAdminPassword, setAdminSession, verifyAdminCredentials } from "@/lib/session";
import { config } from "@/lib/config";
import { sendEmail } from "@/lib/email";
import { checkRateLimit, clientKey, rateLimitResponse, RATE_RULES } from "@/lib/rate-limit";
import { clampText, csrfGuard, normalizeEmail, readJsonBody } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Studio (admin) login: email + password, both checked against env config. */
export async function POST(request: Request) {
  const crossSite = csrfGuard(request);
  if (crossSite) return crossSite;

  const parsed = await readJsonBody<{ email?: string; password?: string }>(request);
  if (!parsed) return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });
  const email = normalizeEmail(parsed.email);
  const password = clampText(parsed.password, 200);

  // rate limited per client, and additionally per target account so one
  // attacker cannot lock out the owner from a single IP rotation
  const perClient = checkRateLimit(clientKey(request, "adminLogin"), RATE_RULES.adminLogin);
  if (!perClient.ok) return rateLimitResponse(perClient);

  if (!email || !password) {
    return Response.json({ ok: false, error: "Enter your admin email and password." }, { status: 400 });
  }

  if (!verifyAdminCredentials(email, password)) {
    const emailMismatch = email !== config.adminEmail.toLowerCase();
    return Response.json(
      {
        ok: false,
        error: emailMismatch
          ? `“${email}” is not the admin address configured for this store (${config.adminEmail}).`
          : "That password does not match.",
      },
      { status: 401 },
    );
  }

  await setAdminSession();
  await sendEmail({
    to: config.adminEmail,
    subject: `${config.storeName} studio sign-in`,
    text: `A studio sign-in succeeded for ${config.adminEmail} at ${new Date().toISOString()}.\nIf this was not you, change ADMIN_PASSWORD in your environment.`,
    kind: "auth",
  });

  return Response.json({
    ok: true,
    email: config.adminEmail,
    warning: isDefaultAdminPassword()
      ? "You are signed in with the default password. Set ADMIN_PASSWORD before going live."
      : null,
  });
}

export async function DELETE() {
  await clearAdminSession();
  return Response.json({ ok: true });
}
