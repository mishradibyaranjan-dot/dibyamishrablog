// Server-only wiring for origin protection. Called once per request from
// src/server.ts, before any application code runs.
import {
  ORIGIN_TOKEN_HEADER,
  decideOriginRequest,
  sanitizeGatewayHeaders,
} from "./origin-guard";

// One audit record per caller per minute keeps a flood of refused requests
// from flooding the security log.
const lastLogged = new Map<string, number>();
const LOG_INTERVAL_MS = 60_000;
const MAX_TRACKED_CALLERS = 500;

async function logRefusedRequest(request: Request, pathname: string, reason: string) {
  try {
    const { getClientIp, recordSecurityEvent } = await import("./security-events.server");
    const ip = getClientIp(request);
    const key = ip ?? "unknown";
    const now = Date.now();
    if (now - (lastLogged.get(key) ?? 0) < LOG_INTERVAL_MS) return;
    if (lastLogged.size >= MAX_TRACKED_CALLERS) lastLogged.clear();
    lastLogged.set(key, now);
    await recordSecurityEvent({
      severity: "medium",
      eventType: "origin_token_rejected",
      ip,
      userAgent: request.headers.get("user-agent"),
      targetPath: pathname,
      actionTaken: "request_denied",
      metadata: { reason },
    });
  } catch (error) {
    console.error("origin guard logging failed", error);
  }
}

export async function applyOriginGuard(
  request: Request,
): Promise<{ request: Request } | { response: Response }> {
  const url = new URL(request.url);
  const decision = decideOriginRequest({
    hostname: url.hostname,
    pathname: url.pathname,
    token: request.headers.get(ORIGIN_TOKEN_HEADER),
    env: process.env,
  });

  if (!decision.allowed) {
    await logRefusedRequest(request, url.pathname, decision.reason);
    return {
      response: new Response("Forbidden", {
        status: 403,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      }),
    };
  }
  return { request: sanitizeGatewayHeaders(request, decision.gatewayVerified) };
}
