import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { corsHeadersFor, isAllowedOrigin } from "@/lib/origin.server";
import { isBlockedEmail, BLOCKED_EMAIL_MESSAGE } from "@/lib/blocked-domains";

const NewsletterSchema = z.object({
  email: z.string().trim().email().max(255).regex(/^[^\r\n]*$/),
});

export const Route = createFileRoute("/api/public/newsletter")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: corsHeadersFor(request) }),
      POST: async ({ request }) => {
        const cors = corsHeadersFor(request);
        if (!isAllowedOrigin(request)) {
          return Response.json({ error: "Forbidden" }, { status: 403, headers: cors });
        }
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400, headers: cors });
        }
        const parsed = NewsletterSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json({ error: "Invalid email" }, { status: 400, headers: cors });
        }
        const email = parsed.data.email;
        if (isBlockedEmail(email)) {
          return Response.json({ error: BLOCKED_EMAIL_MESSAGE }, { status: 400, headers: cors });
        }


        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: disposable } = await supabaseAdmin.rpc("is_disposable_email", { _email: email });
          if (disposable) {
            return Response.json(
              { error: "Please use a permanent email address — disposable providers are not accepted." },
              { status: 400, headers: cors },
            );
          }
          // An unauthenticated request may only add a new address. Existing rows
          // (active or unsubscribed) are never changed here, so nobody can alter
          // another person's subscription; the response is the same either way.
          const { data: existing } = await supabaseAdmin
            .from("newsletter_subscribers")
            .select("id")
            .eq("email", email)
            .maybeSingle();
          if (existing) return Response.json({ ok: true }, { headers: cors });

          const { error } = await supabaseAdmin
            .from("newsletter_subscribers")
            .insert({ email, status: "active", source: "site" });
          // 23505: another request added the same address first — nothing to do.
          if (error?.code === "23505") return Response.json({ ok: true }, { headers: cors });
          if (error) throw error;

          try {
            const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
            await sendTemplateEmail("newsletter-welcome", email, {
              idempotencyKey: `newsletter-welcome-${email}`,
            });
          } catch (e) {
            // Never fail the subscribe just because the welcome mail balked.
            console.error("welcome email send failed", e);
          }

          return Response.json({ ok: true }, { headers: cors });
        } catch (err) {
          console.error("newsletter subscribe failed", err);
          return Response.json(
            { error: "Subscribe failed" },
            { status: 500, headers: cors },
          );
        }
      },
    },
  },
});
