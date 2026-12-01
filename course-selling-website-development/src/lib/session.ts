import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { normalizeEmail, readSignedValue, safeEqual, signValue } from "@/lib/security";

export const ADMIN_COOKIE = "inkwell_admin";
export const LEARNER_COOKIE = "inkwell_learner";

export const ADMIN_EMAIL = config.adminEmail;
export const ADMIN_PASSWORD = config.adminPassword;
export const DEFAULT_ADMIN_PASSWORD = "inkwell-admin";

export function isDefaultAdminPassword() {
  return config.adminPassword === DEFAULT_ADMIN_PASSWORD;
}

const COOKIE_BASE = {
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/**
 * Admin session token. Bound to the configured email + password so rotating
 * either one immediately invalidates every issued cookie, and signed with the
 * server secret so it cannot be forged or guessed.
 */
export function adminToken(password: string, email: string = config.adminEmail) {
  return createHmac("sha256", `inkwell-admin::${password}`)
    .update(email.toLowerCase())
    .digest("hex")
    .slice(0, 32);
}

export function verifyAdminCredentials(email: string, password: string) {
  // both comparisons are constant-time; evaluated together so the response
  // time does not reveal which half was wrong
  const emailOk = safeEqual(normalizeEmail(email), config.adminEmail.toLowerCase());
  const passwordOk = safeEqual(String(password ?? ""), config.adminPassword);
  return emailOk && passwordOk;
}

export async function isAdmin() {
  const store = await cookies();
  const raw = readSignedValue(store.get(ADMIN_COOKIE)?.value);
  if (!raw) return false;
  return safeEqual(raw, adminToken(config.adminPassword));
}

export async function setAdminSession() {
  const store = await cookies();
  store.set(ADMIN_COOKIE, signValue(adminToken(config.adminPassword)), {
    ...COOKIE_BASE,
    httpOnly: true,
    maxAge: 60 * 60 * 8, // 8 hours — shorter than before, admin surface
  });
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

/**
 * Learner identity. Signed + httpOnly so it cannot be read or forged by page
 * scripts. Note the trust model: this is a passwordless demo identity keyed to
 * the email used at checkout, so progress and certificates are scoped to a
 * signed cookie rather than being freely editable from the browser.
 */
export async function getLearnerEmail() {
  const store = await cookies();
  return readSignedValue(store.get(LEARNER_COOKIE)?.value);
}

export async function setLearnerEmail(email: string) {
  const store = await cookies();
  store.set(LEARNER_COOKIE, signValue(normalizeEmail(email)), {
    ...COOKIE_BASE,
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearLearnerEmail() {
  const store = await cookies();
  store.delete(LEARNER_COOKIE);
}

export { isEmail } from "@/lib/validation";
