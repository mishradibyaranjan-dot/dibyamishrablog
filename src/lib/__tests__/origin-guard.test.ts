import { describe, expect, it } from "vitest";

import {
  ORIGIN_TOKEN_HEADER,
  TRUSTED_CLIENT_IP_HEADER,
  decideOriginRequest,
  isPreviewOrLocalHost,
  originGuardMode,
  sanitizeGatewayHeaders,
  timingSafeEqual,
} from "../origin-guard";

const TOKEN = "t".repeat(48);
const ON = { DIAA_REQUIRE_ORIGIN_PROXY: "true", DIAA_ORIGIN_TOKEN: TOKEN };
const live = { hostname: "www.dibyamishra.co.in", pathname: "/contact" };

describe("origin guard mode", () => {
  it("stays off unless enforcement is explicitly switched on", () => {
    expect(originGuardMode({})).toBe("off");
    expect(originGuardMode({ DIAA_ORIGIN_TOKEN: TOKEN })).toBe("off");
    expect(originGuardMode({ DIAA_REQUIRE_ORIGIN_PROXY: "false", DIAA_ORIGIN_TOKEN: TOKEN })).toBe("off");
  });

  it("enforces only with a secret of at least 32 characters", () => {
    expect(originGuardMode(ON)).toBe("enforcing");
    expect(originGuardMode({ DIAA_REQUIRE_ORIGIN_PROXY: "true" })).toBe("misconfigured");
    expect(originGuardMode({ DIAA_REQUIRE_ORIGIN_PROXY: "true", DIAA_ORIGIN_TOKEN: "short" })).toBe("misconfigured");
  });
});

describe("origin guard decisions", () => {
  it("lets every request through while enforcement is off", () => {
    expect(decideOriginRequest({ ...live, token: null, env: { DIAA_ORIGIN_TOKEN: TOKEN } })).toEqual({
      allowed: true,
      via: "not-enforced",
      gatewayVerified: false,
    });
  });

  it("refuses a direct request with no secret", () => {
    expect(decideOriginRequest({ ...live, token: null, env: ON })).toEqual({
      allowed: false,
      reason: "missing-token",
    });
  });

  it("refuses a request with the wrong secret", () => {
    expect(decideOriginRequest({ ...live, token: "x".repeat(48), env: ON })).toEqual({
      allowed: false,
      reason: "invalid-token",
    });
    expect(decideOriginRequest({ ...live, token: TOKEN.slice(0, 47), env: ON })).toEqual({
      allowed: false,
      reason: "invalid-token",
    });
  });

  it("accepts a request carrying the correct secret", () => {
    expect(decideOriginRequest({ ...live, token: TOKEN, env: ON })).toEqual({
      allowed: true,
      via: "gateway",
      gatewayVerified: true,
    });
  });

  it("keeps scheduled jobs and email callbacks reachable", () => {
    for (const pathname of ["/api/public/cron/jobs-sync", "/lovable/email/events"]) {
      expect(decideOriginRequest({ hostname: live.hostname, pathname, token: null, env: ON })).toMatchObject({
        allowed: true,
        via: "exempt-path",
      });
    }
    expect(decideOriginRequest({ hostname: live.hostname, pathname: "/api/public/contact", token: null, env: ON })).toMatchObject({ allowed: false });
  });

  it("keeps previews and local development reachable", () => {
    expect(decideOriginRequest({ hostname: "localhost", pathname: "/", token: null, env: ON })).toMatchObject({
      allowed: true,
      via: "exempt-host",
    });
  });

  it("never locks visitors out when the secret is missing", () => {
    expect(decideOriginRequest({ ...live, token: null, env: { DIAA_REQUIRE_ORIGIN_PROXY: "true" } })).toMatchObject({
      allowed: true,
      via: "not-enforced",
      gatewayVerified: false,
    });
  });
});

describe("preview host recognition", () => {
  it("recognises preview and local hosts", () => {
    expect(isPreviewOrLocalHost("id-preview--0b1c2d3e-0000-4000-8000-000000000000.lovable.app")).toBe(true);
    expect(isPreviewOrLocalHost("preview--example.lovable.app")).toBe(true);
    expect(isPreviewOrLocalHost("127.0.0.1")).toBe(true);
  });

  it("treats the published and custom addresses as public", () => {
    expect(isPreviewOrLocalHost("www.dibyamishra.co.in")).toBe(false);
    expect(isPreviewOrLocalHost("dibyamishrablog.lovable.app")).toBe(false);
    expect(isPreviewOrLocalHost("preview--example.lovable.app.attacker.example")).toBe(false);
  });
});

describe("gateway header handling", () => {
  it("drops forged gateway headers on unverified requests", () => {
    const forged = new Request("https://www.dibyamishra.co.in/", {
      headers: { [TRUSTED_CLIENT_IP_HEADER]: "203.0.113.9", "cf-connecting-ip": "198.51.100.7" },
    });
    const out = sanitizeGatewayHeaders(forged, false);
    expect(out.headers.get(TRUSTED_CLIENT_IP_HEADER)).toBeNull();
    expect(out.headers.get("cf-connecting-ip")).toBe("198.51.100.7");
  });

  it("uses the gateway's visitor address only on verified requests", () => {
    const viaGateway = new Request("https://www.dibyamishra.co.in/", {
      headers: {
        [ORIGIN_TOKEN_HEADER]: TOKEN,
        [TRUSTED_CLIENT_IP_HEADER]: "203.0.113.9",
        "cf-connecting-ip": "198.51.100.7",
      },
    });
    const out = sanitizeGatewayHeaders(viaGateway, true);
    expect(out.headers.get("cf-connecting-ip")).toBe("203.0.113.9");
    expect(out.headers.get(ORIGIN_TOKEN_HEADER)).toBeNull();
  });

  it("ignores a visitor address that is not an address", () => {
    const odd = new Request("https://www.dibyamishra.co.in/", {
      headers: { [TRUSTED_CLIENT_IP_HEADER]: "<script>", "cf-connecting-ip": "198.51.100.7" },
    });
    expect(sanitizeGatewayHeaders(odd, true).headers.get("cf-connecting-ip")).toBe("198.51.100.7");
  });

  it("leaves ordinary requests untouched", () => {
    const plain = new Request("https://www.dibyamishra.co.in/");
    expect(sanitizeGatewayHeaders(plain, false)).toBe(plain);
  });
});

describe("timingSafeEqual", () => {
  it("matches only identical strings", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});
