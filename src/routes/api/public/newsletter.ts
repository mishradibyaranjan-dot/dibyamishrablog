import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { corsHeadersFor, isAllowedOrigin } from "@/lib/origin.server";
import { isBlockedEmail } from "@/lib/blocked-domains";
import { canResendConfirmation, hashConfirmToken, newConfirmToken } from "@/lib/newsletter-confirm";

const SITE_URL = "https://www.dibyamishra.co.in";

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
          return Response.json({ error: "Subscribe failed" }, { status: 400, headers: cors });
        }


        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: disposable } = await supabaseAdmin.rpc("is_disposable_email", { _email: email });
          if (disposable) {
            return Response.json(
              { error: "Subscribe failed" },
              { status: 400, headers: cors },
            );
          }
          // An unauthenticated request never creates an active subscriber. A new
          // address is stored as pending and receives one confirmation link; only
          // its owner can make it active. Confirmed and unsubscribed rows are
          // never changed here, and the response is the same in every case.
          const { data: existing } = await supabaseAdmin
            .from("newsletter_subscribers")
            .select("id, status, confirm_sent_at")
            .eq("email", email)
            .maybeSingle();
          if (existing && existing.status !== "pending") {
            return Response.json({ ok: true }, { headers: cors });
          }
          if (existing && !canResendConfirmation(existing.confirm_sent_at, Date.now())) {
            return Response.json({ ok: true }, { headers: cors });
          }

          const token = newConfirmToken();
          const hash = await hashConfirmToken(token);
          const sentAt = new Date().toISOString();
          let rowId: string;
          if (existing) {
            const { error } = await supabaseAdmin
              .from("newsletter_subscribers")
              .update({ confirm_token_hash: hash, confirm_sent_at: sentAt })
              .eq("id", existing.id)
              .eq("status", "pending");
            if (error) throw error;
            rowId = existing.id;
          } else {
            const { data: inserted, error } = await supabaseAdmin
              .from("newsletter_subscribers")
              .insert({ email, status: "pending", source: "site", confirm_token_hash: hash, confirm_sent_at: sentAt })
              .select("id")
              .single();
            // 23505: another request added the same address first — nothing to do.
            if (error?.code === "23505") return Response.json({ ok: true }, { headers: cors });
            if (error || !inserted) throw error ?? new Error("insert failed");
            rowId = inserted.id;
          }

          // The link points at the site the visitor signed up on (already checked
          // against the allowed list above), otherwise at the public address.
          const origin = request.headers.get("origin");
          const base = origin ? new URL(origin).origin : SITE_URL;
          try {
            const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
            await sendTemplateEmail("newsletter-confirm", email, {
              templateData: { confirmUrl: `${base}/email/confirm?token=${token}` },
              idempotencyKey: `newsletter-confirm-${hash}`,
            });
          } catch (e) {
            // Let the visitor ask again instead of waiting a day for a mail that never left.
            console.error("confirmation email send failed", e instanceof Error ? e.message : String(e));
            await supabaseAdmin
              .from("newsletter_subscribers")
              .update({ confirm_sent_at: null, confirm_token_hash: null })
              .eq("id", rowId)
              .eq("status", "pending");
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
