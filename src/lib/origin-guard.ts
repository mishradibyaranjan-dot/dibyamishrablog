/**
 * Origin protection: when a security gateway (Cloudflare or a self-hosted
 * reverse proxy) sits in front of the site, it adds a shared secret to every
 * request it forwards. With enforcement on, requests that arrive without that
 * secret are refused, so the site cannot be reached around the gateway.
 *
 * Pure decision logic only (no I/O) so it is unit-tested directly. The
 * request wiring lives in origin-guard.server.ts.
 */

export const ORIGIN_TOKEN_HEADER = "x-diaa-origin-token";
/** Real visitor address, honoured only on requests that carry a valid token. */
export const TRUSTED_CLIENT_IP_HEADER = "x-diaa-client-ip";
export const MIN_ORIGIN_TOKEN_LENGTH = 32;

export type OriginEnv = Readonly<Record<string, string | undefined>>;
export type OriginGuardMode = "off" | "enforcing" | "misconfigured";

/**
 * Callers that reach the site directly and prove who they are another way:
 * scheduled jobs (server-only bearer secret) and managed email callbacks
 * (signed by the email service).
 */
export const ORIGIN_EXEMPT_PATH_PREFIXES = ["/api/public/cron/", "/lovable/email/"] as const;

const PREVIEW_SUFFIXES = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const LIVE_PREVIEW_SUFFIXES = [".lovableproject.com", ".lovableproject-dev.com"];

function usableToken(env: OriginEnv): string | null {
  const token = (env["DIAA_ORIGIN_TOKEN"] ?? "").trim();
  return token.length >= MIN_ORIGIN_TOKEN_LENGTH ? token : null;
}

export function originGuardMode(env: OriginEnv): OriginGuardMode {
  const required = /^(1|true|on|yes)$/i.test((env["DIAA_REQUIRE_ORIGIN_PROXY"] ?? "").trim());
  if (!required) return "off";
  // Enforcing without a usable secret would lock every visitor out, so the
  // guard stays open and the Security Center reports the misconfiguration.
  return usableToken(env) ? "enforcing" : "misconfigured";
}

export function isOriginTokenConfigured(env: OriginEnv): boolean {
  return usableToken(env) !== null;
}

/** Local development and Lovable preview hosts never sit behind the gateway. */
export function isPreviewOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
  const first = host.split(".")[0] ?? "";
  if (PREVIEW_SUFFIXES.some((s) => host.endsWith(s))) {
    if (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first)) return true;
    if (/^project--[0-9a-f-]{36}-dev$/.test(first)) return true;
    if (/^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/.test(first)) return true;
  }
  return LIVE_PREVIEW_SUFFIXES.some((s) => host.endsWith(s));
}

export function isOriginExemptPath(pathname: string): boolean {
  return ORIGIN_EXEMPT_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** Compares without stopping at the first differing character. */
export function timingSafeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

export type OriginDecision =
  | {
      allowed: true;
      via: "not-enforced" | "exempt-host" | "exempt-path" | "gateway";
      /** True only when the request carried the correct gateway secret. */
      gatewayVerified: boolean;
    }
  | { allowed: false; reason: "missing-token" | "invalid-token" };

export function decideOriginRequest(input: {
  hostname: string;
  pathname: string;
  token: string | null;
  env: OriginEnv;
}): OriginDecision {
  const expected = usableToken(input.env);
  const presented = input.token?.trim() ?? "";
  const gatewayVerified =
    expected !== null && presented.length > 0 && timingSafeEqual(presented, expected);

  if (originGuardMode(input.env) !== "enforcing") {
    return { allowed: true, via: "not-enforced", gatewayVerified };
  }
  if (gatewayVerified) return { allowed: true, via: "gateway", gatewayVerified: true };
  if (isPreviewOrLocalHost(input.hostname)) {
    return { allowed: true, via: "exempt-host", gatewayVerified: false };
  }
  if (isOriginExemptPath(input.pathname)) {
    return { allowed: true, via: "exempt-path", gatewayVerified: false };
  }
  return { allowed: false, reason: presented ? "invalid-token" : "missing-token" };
}

const IP_PATTERN = /^[0-9a-f:.]{3,45}$/i;

/**
 * Gateway-only headers never reach application code. The visitor address the
 * gateway reports replaces the connecting address only on verified requests;
 * on any other request both headers are dropped so nobody can forge them.
 */
export function sanitizeGatewayHeaders(request: Request, gatewayVerified: boolean): Request {
  const hasToken = request.headers.has(ORIGIN_TOKEN_HEADER);
  const hasClientIp = request.headers.has(TRUSTED_CLIENT_IP_HEADER);
  if (!hasToken && !hasClientIp) return request;

  const headers = new Headers(request.headers);
  const clientIp = (headers.get(TRUSTED_CLIENT_IP_HEADER) ?? "").trim();
  headers.delete(ORIGIN_TOKEN_HEADER);
  headers.delete(TRUSTED_CLIENT_IP_HEADER);
  if (gatewayVerified && IP_PATTERN.test(clientIp)) {
    headers.set("cf-connecting-ip", clientIp);
  }
  return new Request(request, { headers });
}
