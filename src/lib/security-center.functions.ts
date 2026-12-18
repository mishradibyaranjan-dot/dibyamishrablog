import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  UNAVAILABLE_TELEMETRY,
  buildIndicators,
  overallStatus,
  type ActivityCounts,
  type DatabasePosture,
} from "./security-center";

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function toNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

// ---------- Admin: Security Center overview ----------
export const getSecurityCenter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { findHeaderMisconfigurations, SECURITY_HEADERS } = await import("./security-headers");
    const { originGuardMode, isOriginTokenConfigured } = await import("./origin-guard");

    const request = getRequest();
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const https = (forwardedProto ?? new URL(request.url).protocol.replace(":", "")) === "https";

    const now = Date.now();
    const day = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const week = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();

    const countEvents = async (eventType: string, since: string): Promise<number> => {
      const { count, error } = await supabaseAdmin
        .from("security_events")
        .select("id", { count: "exact", head: true })
        .eq("event_type", eventType)
        .gte("created_at", since);
      if (error) throw error;
      return count ?? 0;
    };

    let activity: ActivityCounts | null = null;
    try {
      const [f24, f7, l24, l7, b24, b7, s24, s7, g24, g7, blocks] = await Promise.all([
        countEvents("failed_login", day),
        countEvents("failed_login", week),
        countEvents("brute_force_block", day),
        countEvents("brute_force_block", week),
        countEvents("blocked_ip_request", day),
        countEvents("blocked_ip_request", week),
        countEvents("scanner_probe", day),
        countEvents("scanner_probe", week),
        countEvents("origin_token_rejected", day),
        countEvents("origin_token_rejected", week),
        supabaseAdmin
          .from("ip_blocks")
          .select("id", { count: "exact", head: true })
          .or(`expires_at.is.null,expires_at.gt.${new Date(now).toISOString()}`)
          .then((r) => {
            if (r.error) throw r.error;
            return r.count ?? 0;
          }),
      ]);
      activity = {
        failedLogins24h: f24,
        failedLogins7d: f7,
        signInLockouts24h: l24,
        signInLockouts7d: l7,
        blockedRequests24h: b24,
        blockedRequests7d: b7,
        scannerProbes24h: s24,
        scannerProbes7d: s7,
        gatewayBypass24h: g24,
        gatewayBypass7d: g7,
        activeIpBlocks: blocks,
      };
    } catch (error) {
      console.error("security center activity read failed", error);
    }

    let database: DatabasePosture | null = null;
    try {
      const { data, error } = await supabaseAdmin.rpc("security_posture_summary");
      if (error) throw error;
      const raw = (data ?? {}) as Record<string, unknown>;
      database = {
        tablesTotal: toNumber(raw["tables_total"]),
        tablesWithoutRls: stringList(raw["tables_without_rls"]),
        tablesLockedNoPolicy: toNumber(raw["tables_locked_no_policy"]),
        definerFunctionsTotal: toNumber(raw["definer_functions_total"]),
        definerFunctionsAnon: stringList(raw["definer_functions_anon"]),
        bucketsTotal: toNumber(raw["buckets_total"]),
        bucketsPublic: stringList(raw["buckets_public"]),
      };
    } catch (error) {
      console.error("security center database read failed", error);
    }

    const { data: recent } = await supabaseAdmin
      .from("security_events")
      .select("id, created_at, severity, event_type, ip_address, target_path, action_taken")
      .order("created_at", { ascending: false })
      .limit(12);

    const originMode = originGuardMode(process.env);
    const indicators = buildIndicators({
      https,
      headerProblems: findHeaderMisconfigurations(),
      originMode,
      originTokenConfigured: isOriginTokenConfigured(process.env),
      database,
      activity,
    });

    return {
      generatedAt: new Date(now).toISOString(),
      overall: overallStatus(indicators),
      indicators,
      originMode,
      headersSent: Object.keys(SECURITY_HEADERS),
      activity,
      recentEvents: (recent ?? []).map((row) => ({
        id: String(row.id),
        createdAt: String(row.created_at),
        severity: String(row.severity),
        eventType: String(row.event_type),
        ip: row.ip_address ? String(row.ip_address) : null,
        targetPath: row.target_path ? String(row.target_path) : null,
        actionTaken: row.action_taken ? String(row.action_taken) : null,
      })),
      unavailable: [...UNAVAILABLE_TELEMETRY],
    };
  });
