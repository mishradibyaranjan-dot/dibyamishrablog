import { createFileRoute } from "@tanstack/react-router";
import { CONFIRM_TOKEN_PATTERN, hashConfirmToken, isConfirmationExpired } from "@/lib/newsletter-confirm";

const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" };
const INVALID = "This confirmation link is invalid, expired or already used.";

// The link opens a page with a button, so mail scanners that preview links
// cannot confirm a subscription on the owner's behalf.
const page = (token: string, message?: string, done = false) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Confirm newsletter subscription</title></head>
<body style="margin:0;font-family:system-ui,sans-serif;background:#fff;color:#111"><main style="max-width:36rem;margin:10vh auto;padding:2rem;text-align:center">
<h1>${message ? (done ? "Subscription confirmed" : "Subscription not confirmed") : "Confirm your newsletter subscription"}</h1><p>${message ?? "Confirm that you want to receive the monthly newsletter at this address."}</p>
${message ? '<p><a href="/">Return to the website</a></p>' : `<form method="post" action="/email/confirm?token=${token}"><button type="submit" style="min-height:44px;padding:.7rem 1rem">Confirm subscription</button></form>`}
</main></body></html>`;

async function confirm(token: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const hash = await hashConfirmToken(token);
  const { data: row, error } = await supabaseAdmin
    .from("newsletter_subscribers")
    .select("id, email, confirm_sent_at")
    .eq("confirm_token_hash", hash)
    .eq("status", "pending")
    .maybeSingle();
  if (error || !row || isConfirmationExpired(row.confirm_sent_at, Date.now())) {
    return { ok: false, status: 404, message: INVALID };
  }
  const now = new Date().toISOString();
  const { data: updated, error: updateError } = await supabaseAdmin
    .from("newsletter_subscribers")
    .update({ status: "active", confirmed_at: now, subscribed_at: now, confirm_token_hash: null })
    .eq("id", row.id)
    .eq("status", "pending")
    .select("id");
  if (updateError) return { ok: false, status: 500, message: "We could not confirm your subscription. Please try again." };
  if (!updated?.length) return { ok: false, status: 404, message: INVALID };

  try {
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    await sendTemplateEmail("newsletter-welcome", row.email, { idempotencyKey: `newsletter-welcome-${row.email}` });
  } catch (e) {
    console.error("welcome email send failed", e instanceof Error ? e.message : String(e));
  }
  return { ok: true, status: 200, message: "Thank you. You will receive the next newsletter at this address." };
}

export const Route = createFileRoute("/email/confirm")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        if (!CONFIRM_TOKEN_PATTERN.test(token)) return new Response(page("", INVALID), { status: 400, headers });
        return new Response(page(token), { headers });
      },
      POST: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        if (!CONFIRM_TOKEN_PATTERN.test(token)) return new Response(page("", INVALID), { status: 400, headers });
        const result = await confirm(token);
        return new Response(page("", result.message, result.ok), { status: result.status, headers });
      },
    },
  },
});
