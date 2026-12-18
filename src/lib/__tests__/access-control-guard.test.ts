import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * Static access-control guards. They fail when a new server action is added
 * without sign-in, a scheduled endpoint loses its secret check, or the gateway
 * secret is referenced from code that could reach the browser.
 */

const SRC = resolve(__dirname, "../..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f));
const rel = (f: string) => relative(SRC, f).replaceAll("\\", "/");

/** Server actions that are public by design. Adding one here is a deliberate decision. */
const PUBLIC_SERVER_FUNCTIONS = [
  "getCareerJob",
  "getJob",
  "listJobLocations",
  "listJobs",
  "listSources",
  "recordClientFailedLogin",
  "recordWebVital",
  "reportJob",
];

describe("server actions", () => {
  it("require sign-in unless listed as public by design", () => {
    const open: string[] = [];
    for (const file of files.filter((f) => f.endsWith(".functions.ts"))) {
      const parts = readFileSync(file, "utf8").split(/export const (\w+) = createServerFn/);
      for (let i = 1; i < parts.length; i += 2) {
        const name = parts[i] ?? "";
        const chain = (parts[i + 1] ?? "").split(".handler(")[0] ?? "";
        if (!/\.middleware\(\[[^\]]*requireSupabaseAuth/.test(chain)) open.push(name);
      }
    }
    expect(open.sort()).toEqual(PUBLIC_SERVER_FUNCTIONS);
  });

  it("check the administrator role inside every admin-only module", () => {
    const adminModules = [
      "lib/security-center.functions.ts",
      "lib/security-events.functions.ts",
      "lib/visitor-audit.functions.ts",
      "lib/reports.functions.ts",
      "lib/contact-admin.functions.ts",
    ];
    for (const module of adminModules) {
      const source = readFileSync(join(SRC, module), "utf8");
      expect(source, module).toMatch(/user_roles|has_role|assertAdmin|requireAdmin/);
    }
  });
});

describe("scheduled endpoints", () => {
  it("each verify the server-only schedule secret", () => {
    const cron = files.filter((f) => rel(f).startsWith("routes/api/public/cron/"));
    expect(cron.length).toBeGreaterThan(0);
    for (const file of cron) {
      expect(readFileSync(file, "utf8"), rel(file)).toContain("CRON_SECRET");
    }
  });
});

describe("gateway secret", () => {
  it("is read only by server-side origin protection code", () => {
    const allowed = new Set([
      "lib/origin-guard.ts",
      "lib/__tests__/origin-guard.test.ts",
      "lib/__tests__/origin-guard-request.test.ts",
      "lib/__tests__/access-control-guard.test.ts",
    ]);
    const offenders = files
      .filter((f) => readFileSync(f, "utf8").includes("DIAA_ORIGIN_TOKEN"))
      .map(rel)
      .filter((f) => !allowed.has(f));
    expect(offenders).toEqual([]);
  });

  it("is never exposed through a browser-visible setting", () => {
    const offenders = files
      .filter((f) => /VITE_[A-Z_]*(ORIGIN_TOKEN|SECRET|SERVICE_ROLE)/.test(readFileSync(f, "utf8")))
      .map(rel)
      .filter((f) => f !== "lib/__tests__/access-control-guard.test.ts");
    expect(offenders).toEqual([]);
  });
});
