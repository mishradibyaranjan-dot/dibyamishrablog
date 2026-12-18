/**
 * Security Center status rules. Every indicator is derived from something the
 * site can actually verify; anything it cannot see is reported as
 * "unavailable" rather than guessed.
 */
import type { OriginGuardMode } from "./origin-guard";

export type Status = "green" | "amber" | "red" | "unavailable";

export interface Indicator {
  id: string;
  label: string;
  status: Status;
  summary: string;
  detail: string;
}

export interface DatabasePosture {
  tablesTotal: number;
  tablesWithoutRls: string[];
  tablesLockedNoPolicy: number;
  definerFunctionsTotal: number;
  definerFunctionsAnon: string[];
  bucketsTotal: number;
  bucketsPublic: string[];
}

export interface ActivityCounts {
  failedLogins24h: number;
  failedLogins7d: number;
  signInLockouts24h: number;
  signInLockouts7d: number;
  blockedRequests24h: number;
  blockedRequests7d: number;
  scannerProbes24h: number;
  scannerProbes7d: number;
  gatewayBypass24h: number;
  gatewayBypass7d: number;
  activeIpBlocks: number;
}

export interface PostureInput {
  https: boolean;
  headerProblems: string[];
  originMode: OriginGuardMode;
  originTokenConfigured: boolean;
  /** null when the database could not be inspected. */
  database: DatabasePosture | null;
  /** null when the security log could not be read. */
  activity: ActivityCounts | null;
}

const RANK: Record<Status, number> = { unavailable: 0, green: 1, amber: 2, red: 3 };

/** Worst verified status; "unavailable" never improves or worsens the result. */
export function overallStatus(indicators: readonly Indicator[]): Status {
  let worst: Status = "unavailable";
  for (const item of indicators) {
    if (RANK[item.status] > RANK[worst]) worst = item.status;
  }
  return worst;
}

function plural(count: number, noun: string): string {
  if (count === 1) return `1 ${noun}`;
  return `${count} ${noun}${noun.endsWith("s") ? "es" : "s"}`;
}

export function buildIndicators(input: PostureInput): Indicator[] {
  const indicators: Indicator[] = [];

  indicators.push({
    id: "https",
    label: "Encrypted connection",
    status: input.https ? "green" : "amber",
    summary: input.https
      ? "This request arrived over HTTPS."
      : "This request did not arrive over HTTPS.",
    detail: input.https
      ? "Browsers are also told to use HTTPS only for the next year."
      : "Expected in local development. On the live site this needs attention.",
  });

  indicators.push({
    id: "headers",
    label: "Browser protection rules",
    status: input.headerProblems.length === 0 ? "green" : "red",
    summary:
      input.headerProblems.length === 0
        ? "All required protection rules are sent with every page."
        : `${plural(input.headerProblems.length, "rule")} failed the check.`,
    detail:
      input.headerProblems.length === 0
        ? "Covers script and frame restrictions, HTTPS-only, content-type checks, referrer and device-permission limits."
        : input.headerProblems.join(" · "),
  });

  if (input.originMode === "enforcing") {
    indicators.push({
      id: "origin",
      label: "Gateway-only access",
      status: "green",
      summary: "Switched on. Requests that skip the security gateway are refused.",
      detail: "Scheduled jobs and email callbacks stay reachable because they carry their own proof.",
    });
  } else if (input.originMode === "misconfigured") {
    indicators.push({
      id: "origin",
      label: "Gateway-only access",
      status: "red",
      summary: "Switched on, but the shared secret is missing or too short.",
      detail: "The site stays open to avoid locking visitors out. Save a secret of at least 32 characters, or switch enforcement off.",
    });
  } else {
    indicators.push({
      id: "origin",
      label: "Gateway-only access",
      status: "amber",
      summary: "Switched off. The site answers requests directly.",
      detail: input.originTokenConfigured
        ? "The shared secret is saved. Switch enforcement on only after the gateway is connected and tested."
        : "No gateway is connected yet. See the reverse proxy guide for the steps.",
    });
  }

  if (input.database === null) {
    indicators.push({
      id: "database",
      label: "Database access rules",
      status: "unavailable",
      summary: "The database could not be inspected just now.",
      detail: "Reload to try again.",
    });
  } else {
    const db = input.database;
    const problems: string[] = [];
    if (db.tablesWithoutRls.length > 0) {
      problems.push(`${plural(db.tablesWithoutRls.length, "table")} without row-level protection: ${db.tablesWithoutRls.join(", ")}`);
    }
    if (db.bucketsPublic.length > 0) {
      problems.push(`${plural(db.bucketsPublic.length, "public file store")}: ${db.bucketsPublic.join(", ")}`);
    }
    if (db.definerFunctionsAnon.length > 0) {
      problems.push(`${plural(db.definerFunctionsAnon.length, "privileged function")} open to visitors: ${db.definerFunctionsAnon.join(", ")}`);
    }
    indicators.push({
      id: "database",
      label: "Database access rules",
      status: problems.length === 0 ? "green" : "red",
      summary:
        problems.length === 0
          ? `All ${db.tablesTotal} tables have row-level protection.`
          : problems.join(" · "),
      detail: `${db.tablesLockedNoPolicy} tables are reachable by the server only · ${db.bucketsTotal - db.bucketsPublic.length} of ${db.bucketsTotal} file stores private · ${db.definerFunctionsTotal} privileged functions, ${db.definerFunctionsAnon.length} open to visitors.`,
    });
  }

  if (input.activity === null) {
    indicators.push({
      id: "sign-in",
      label: "Sign-in protection",
      status: "unavailable",
      summary: "The security log could not be read just now.",
      detail: "Reload to try again.",
    });
  } else {
    const a = input.activity;
    indicators.push({
      id: "sign-in",
      label: "Sign-in protection",
      status: a.signInLockouts24h > 0 ? "amber" : "green",
      summary:
        a.signInLockouts24h > 0
          ? `${plural(a.signInLockouts24h, "lockout")} for repeated failed sign-ins in the last 24 hours.`
          : "No lockouts for repeated failed sign-ins in the last 24 hours.",
      detail: `${plural(a.failedLogins24h, "failed sign-in")} in 24 hours, ${a.failedLogins7d} in 7 days. Counts are historical: the site no longer records failed sign-ins or locks addresses from signed-out reports, which could be forged.`,
    });
    indicators.push({
      id: "probes",
      label: "Automated probing",
      status: "green",
      summary: `${plural(a.scannerProbes24h, "probe")} in the last 24 hours, each refused and blocked for a day.`,
      detail: `${a.scannerProbes7d} in 7 days · ${a.blockedRequests24h} further requests from blocked addresses refused in 24 hours · ${plural(a.activeIpBlocks, "address")} blocked now.`,
    });
  }

  return indicators;
}

/** Protection the site cannot observe from the inside. */
export const UNAVAILABLE_TELEMETRY: ReadonlyArray<{ label: string; reason: string }> = [
  {
    label: "Firewall, bot and flood-protection activity",
    reason: "Recorded by the security gateway, not by the site. No gateway is connected to this dashboard.",
  },
  {
    label: "Request-rate limit violations",
    reason: "Rate limits belong on the gateway; the site itself does not lock out sign-in attempts.",
  },
  {
    label: "Encryption between gateway and site",
    reason: "Can only be confirmed in the gateway's own settings.",
  },
  {
    label: "Vulnerability scan findings",
    reason: "Shown in the Security panel of the Lovable editor. Package checks run on every code change in GitHub.",
  },
];
