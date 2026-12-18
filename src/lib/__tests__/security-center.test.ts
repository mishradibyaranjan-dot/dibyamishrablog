import { describe, expect, it } from "vitest";

import { buildIndicators, overallStatus, type PostureInput } from "../security-center";

const healthy: PostureInput = {
  https: true,
  headerProblems: [],
  originMode: "enforcing",
  originTokenConfigured: true,
  database: {
    tablesTotal: 56,
    tablesWithoutRls: [],
    tablesLockedNoPolicy: 11,
    definerFunctionsTotal: 27,
    definerFunctionsAnon: [],
    bucketsTotal: 1,
    bucketsPublic: [],
  },
  activity: {
    failedLogins24h: 0,
    failedLogins7d: 3,
    signInLockouts24h: 0,
    signInLockouts7d: 0,
    blockedRequests24h: 4,
    blockedRequests7d: 20,
    scannerProbes24h: 2,
    scannerProbes7d: 9,
    gatewayBypass24h: 0,
    gatewayBypass7d: 0,
    activeIpBlocks: 2,
  },
};

const statusOf = (input: PostureInput, id: string) =>
  buildIndicators(input).find((item) => item.id === id)?.status;

describe("Security Center status rules", () => {
  it("is green only when every verified check passes", () => {
    expect(overallStatus(buildIndicators(healthy))).toBe("green");
  });

  it("is amber while gateway-only access is switched off", () => {
    const input = { ...healthy, originMode: "off" as const };
    expect(statusOf(input, "origin")).toBe("amber");
    expect(overallStatus(buildIndicators(input))).toBe("amber");
  });

  it("is red when enforcement is on without a usable secret", () => {
    expect(statusOf({ ...healthy, originMode: "misconfigured", originTokenConfigured: false }, "origin")).toBe("red");
  });

  it("is red when a table loses row-level protection", () => {
    const input = { ...healthy, database: { ...healthy.database!, tablesWithoutRls: ["profiles"] } };
    expect(statusOf(input, "database")).toBe("red");
    expect(overallStatus(buildIndicators(input))).toBe("red");
  });

  it("is red when a file store is public or a privileged function is open to visitors", () => {
    expect(statusOf({ ...healthy, database: { ...healthy.database!, bucketsPublic: ["resumes"] } }, "database")).toBe("red");
    expect(statusOf({ ...healthy, database: { ...healthy.database!, definerFunctionsAnon: ["has_role"] } }, "database")).toBe("red");
  });

  it("is red when a browser protection rule is missing", () => {
    expect(statusOf({ ...healthy, headerProblems: ["Content-Security-Policy is missing"] }, "headers")).toBe("red");
  });

  it("is amber after a sign-in lockout in the last 24 hours", () => {
    const input = { ...healthy, activity: { ...healthy.activity!, signInLockouts24h: 1 } };
    expect(statusOf(input, "sign-in")).toBe("amber");
  });

  it("reports unreadable sources as unavailable instead of guessing", () => {
    const input = { ...healthy, database: null, activity: null };
    expect(statusOf(input, "database")).toBe("unavailable");
    expect(statusOf(input, "sign-in")).toBe("unavailable");
    expect(overallStatus(buildIndicators(input))).toBe("green");
  });
});
