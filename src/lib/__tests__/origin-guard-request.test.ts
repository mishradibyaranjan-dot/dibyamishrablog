import { afterEach, describe, expect, it, vi } from "vitest";

const recordSecurityEvent = vi.fn(async () => {});
vi.mock("../security-events.server", () => ({
  getClientIp: (request: Request) => request.headers.get("cf-connecting-ip"),
  recordSecurityEvent,
}));

import { applyOriginGuard } from "../origin-guard.server";

const TOKEN = "g".repeat(40);

function enforce() {
  vi.stubEnv("DIAA_REQUIRE_ORIGIN_PROXY", "true");
  vi.stubEnv("DIAA_ORIGIN_TOKEN", TOKEN);
}

afterEach(() => {
  vi.unstubAllEnvs();
  recordSecurityEvent.mockClear();
});

describe("origin protection on real requests", () => {
  it("answers 403 to a direct request and records it once per caller", async () => {
    enforce();
    const direct = () =>
      new Request("https://www.dibyamishra.co.in/admin/security-center", {
        headers: { "cf-connecting-ip": "198.51.100.20" },
      });
    const first = await applyOriginGuard(direct());
    const second = await applyOriginGuard(direct());
    expect("response" in first && first.response.status).toBe(403);
    expect("response" in second && second.response.status).toBe(403);
    expect(recordSecurityEvent).toHaveBeenCalledTimes(1);
    expect(recordSecurityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "origin_token_rejected", actionTaken: "request_denied" }),
    );
  });

  it("answers 403 to a request with a wrong secret", async () => {
    enforce();
    const result = await applyOriginGuard(
      new Request("https://www.dibyamishra.co.in/", {
        headers: { "x-diaa-origin-token": "wrong".repeat(8), "cf-connecting-ip": "198.51.100.21" },
      }),
    );
    expect("response" in result && result.response.status).toBe(403);
  });

  it("passes a gateway request on without the secret attached", async () => {
    enforce();
    const result = await applyOriginGuard(
      new Request("https://www.dibyamishra.co.in/api/public/contact", {
        method: "POST",
        body: JSON.stringify({ ok: true }),
        headers: { "x-diaa-origin-token": TOKEN, "content-type": "application/json" },
      }),
    );
    if (!("request" in result)) throw new Error("expected the request to pass");
    expect(result.request.headers.get("x-diaa-origin-token")).toBeNull();
    expect(await result.request.json()).toEqual({ ok: true });
    expect(recordSecurityEvent).not.toHaveBeenCalled();
  });

  it("changes nothing while enforcement is off", async () => {
    const request = new Request("https://www.dibyamishra.co.in/");
    const result = await applyOriginGuard(request);
    expect("request" in result && result.request).toBe(request);
  });
});
