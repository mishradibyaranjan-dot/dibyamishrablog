import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Records that a signed-in account on a blocked domain was signed out.
// Only the domain of the caller's own session is checked and recorded, never
// an address, so nobody can write entries naming someone else or probe the
// admin-only blocklist.
export const logBlockedLoginAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const claimed = context.claims["email"];
      const email = typeof claimed === "string" ? claimed.toLowerCase() : "";
      const domain = email.split("@")[1] ?? "";
      if (!domain) return { ok: true };
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: blocked } = await supabaseAdmin.rpc("is_blocked_email", { _email: email });
      if (!blocked) return { ok: true };
      // One account can reload repeatedly: keep duplicates out of the audit log.
      const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { count } = await supabaseAdmin
        .from("spam_audit_log")
        .select("id", { count: "exact", head: true })
        .eq("domain", domain)
        .eq("action_type", "blocked_login_attempt")
        .gte("created_at", since);
      if ((count ?? 0) >= 5) return { ok: true };
      await supabaseAdmin.from("spam_audit_log").insert({
        action_type: "blocked_login_attempt",
        // The address on a session is not proven to belong to the caller, so
        // only the blocked domain is recorded.
        email: null,
        domain,
        reason: "session blocked: domain on blocklist",
      });
      return { ok: true };
    } catch {
      return { ok: true };
    }
  });
