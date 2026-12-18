import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CONFIRM_TOKEN_PATTERN,
  canResendConfirmation,
  hashConfirmToken,
  isConfirmationExpired,
  newConfirmToken,
} from "../newsletter-confirm";

const HOUR = 60 * 60 * 1000;
const now = Date.parse("2026-12-18T00:00:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();

describe("newsletter confirmation", () => {
  it("creates unguessable links and stores only a fingerprint", async () => {
    const a = newConfirmToken();
    const b = newConfirmToken();
    expect(a).toMatch(CONFIRM_TOKEN_PATTERN);
    expect(a).not.toBe(b);
    const hash = await hashConfirmToken(a);
    expect(hash).toMatch(CONFIRM_TOKEN_PATTERN);
    expect(hash).not.toBe(a);
    expect(await hashConfirmToken(a)).toBe(hash);
  });

  it("sends a pending address at most one confirmation email per day", () => {
    expect(canResendConfirmation(ago(23 * HOUR), now)).toBe(false);
    expect(canResendConfirmation(ago(24 * HOUR), now)).toBe(true);
    expect(canResendConfirmation(null, now)).toBe(true);
  });

  it("expires a confirmation link after seven days", () => {
    expect(isConfirmationExpired(ago(7 * 24 * HOUR - 1000), now)).toBe(false);
    expect(isConfirmationExpired(ago(7 * 24 * HOUR + 1000), now)).toBe(true);
    expect(isConfirmationExpired(null, now)).toBe(true);
  });

  it("never lets the public sign-up create an active subscriber", () => {
    const source = readFileSync(resolve(__dirname, "../../routes/api/public/newsletter.ts"), "utf8");
    expect(source).toContain('status: "pending"');
    expect(source).not.toContain('status: "active"');
  });
});
