// Newsletter sign-up confirmation rules. An address receives newsletters only
// after its owner opens the emailed link, so nobody can subscribe someone else.

export const CONFIRM_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
/** A confirmation link works for seven days. */
export const CONFIRM_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A pending address gets at most one confirmation email per day. */
export const CONFIRM_RESEND_INTERVAL_MS = 24 * 60 * 60 * 1000;

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export function newConfirmToken(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

/** Only this fingerprint is stored, so a database reader cannot confirm for someone. */
export async function hashConfirmToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return hex(new Uint8Array(digest));
}

export function canResendConfirmation(sentAt: string | null, now: number): boolean {
  if (!sentAt) return true;
  return now - new Date(sentAt).getTime() >= CONFIRM_RESEND_INTERVAL_MS;
}

export function isConfirmationExpired(sentAt: string | null, now: number): boolean {
  if (!sentAt) return true;
  return now - new Date(sentAt).getTime() > CONFIRM_LINK_TTL_MS;
}
