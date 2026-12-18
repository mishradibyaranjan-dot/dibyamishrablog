# Reverse proxy and origin protection

How to put a security gateway in front of the site and make the site refuse
requests that go around it. **Nothing in this guide is active until you do the
manual steps below.** Origin enforcement ships switched off.

## What exists today (verified 18 Dec 2026)

- The live site is served by Lovable's managed hosting on Cloudflare's network.
- `http://` requests are redirected to `https://` (301) and browsers are told
  to use HTTPS only for one year (HSTS).
- The hosting address redirects to `https://www.dibyamishra.co.in`, so the
  custom domain is the only public entry point.
- Lovable documents automated abuse protection on published apps. It does not
  document a configurable firewall or a DDoS guarantee, and the site has no
  view of that layer.

## What the application now does

| Piece | Where | Behaviour |
| --- | --- | --- |
| Origin check | `src/lib/origin-guard.ts`, `src/lib/origin-guard.server.ts`, called first in `src/server.ts` | With enforcement on, a request without the correct `X-DIAA-Origin-Token` header gets `403 Forbidden` and one `origin_token_rejected` security record per caller per minute. |
| Secrets | project secrets, server-side only | `DIAA_ORIGIN_TOKEN` (shared secret, 32+ characters) and `DIAA_REQUIRE_ORIGIN_PROXY` (`true` to enforce; anything else is off). |
| Fail-safe | same | Enforcement on without a usable secret does **not** lock the site; the Security Center shows Red instead. |
| Forged headers | same | `X-DIAA-Origin-Token` and `X-DIAA-Client-IP` are removed before application code runs. The gateway's visitor address is used only when the token is valid. |
| Exemptions | same | Lovable preview and local hosts; `/api/public/cron/*` (schedule secret) and `/lovable/email/*` (signed email callbacks), which are called directly and prove themselves another way. |
| Status | `/admin/security-center` | Shows off / enforcing / misconfigured and counts refused requests. |

Static files are served by the hosting layer before application code runs, so
the origin check covers pages, server actions and API routes, not static files.

## Option A — Cloudflare free plan (recommended, no cost)

Manual, outside Lovable. Lovable supports a proxy in front of a custom domain.

1. Add `dibyamishra.co.in` to a Cloudflare account you own (Free plan) and
   move the domain's nameservers to Cloudflare.
2. In Lovable: Project settings → Domains → reconnect the domain with
   **Advanced → Uses Cloudflare or similar proxy**, and create the `CNAME`
   records Lovable shows. Lovable cannot verify records behind a proxy, so
   load the site yourself to confirm.
3. In Cloudflare, set the records to **Proxied** and SSL/TLS mode to
   **Full (strict)** so the hop to the site is encrypted and verified.
4. Rules → Transform Rules → Modify Request Header → **Set static**:
   header `X-DIAA-Origin-Token`, value = the secret saved as
   `DIAA_ORIGIN_TOKEN`. Apply to all incoming requests.
5. Recommended free settings: Bot Fight Mode on; Security level Medium;
   one rate-limiting rule (the free plan includes one) such as
   `/api/public/*` — 60 requests per minute per address, action Block for
   1 minute. See "Rate limits" for values that fit real usage.
6. Test (next section), then switch enforcement on.

## Option B — Self-hosted Caddy

`deploy/Caddyfile` is a validated configuration (`caddy validate`, Caddy
2.11). It needs a server you rent and maintain, so it is documented but not
the recommended route. Set `DIAA_PUBLIC_HOST`, `DIAA_UPSTREAM_HOST` and
`DIAA_ORIGIN_TOKEN` on that server. The hosting address currently redirects
to the custom domain, so the domain setup must be changed (step 2 above)
before Caddy can reach the site without a redirect loop.

## Testing before enforcement

Enforcement stays off (`DIAA_REQUIRE_ORIGIN_PROXY=false`) throughout.

1. Publish the site so it has the secrets.
2. Browse the live site through the gateway: home, Jobs, Contact form,
   newsletter sign-up, sign-in with email and Google, password reset, the
   assistant (streamed answer), resume download, an admin page.
3. Confirm a scheduled job refresh and one outgoing email still complete.
4. In `/admin/security-center`, "Gateway-only access" should read Amber,
   "The shared secret is saved".
5. Only then set `DIAA_REQUIRE_ORIGIN_PROXY` to `true` (Project settings →
   Secrets) and publish.
6. Repeat step 2. The Security Center should read Green. A request sent
   around the gateway should receive 403 and appear under "Requests refused
   for skipping the gateway".

## Rollback

- Set `DIAA_REQUIRE_ORIGIN_PROXY` to `false` and publish. The site answers
  directly again; no code change is needed.
- To remove the gateway: in Cloudflare set the records to DNS only, or
  reconnect the domain in Lovable without the proxy option.
- To undo the code: restore the previous version from the project history.

## Rate limits (gateway level)

The backend has no dependable shared rate limiter, so limits belong on the
gateway. Suggested starting values, sized so real visitors are not blocked:

| Path | Limit per address | Why |
| --- | --- | --- |
| `/auth` and sign-in requests | 10 per minute | The site already locks an address after 5 failures in 15 minutes. |
| `/api/public/contact`, `/api/public/newsletter` | 5 per minute | Forms a person submits once. |
| `/api/public/chat`, `/api/public/interview-coach`, `/api/public/resume-analysis`, `/api/public/tts` | 20 per minute | AI calls cost money; signed-in use is already capped at 60 a day. |
| `/api/public/track-visit` | 60 per minute | One call per page view. |
| everything else | 300 per minute | Normal browsing. |

The Cloudflare free plan includes one rate-limiting rule; use it for
`/api/public/*`. More rules need a paid plan and are out of scope.

## Still manual, outside Lovable

- Cloudflare account, nameserver change, proxy records, TLS mode.
- The header rule that adds the shared secret.
- Bot, firewall and rate-limit rules, and reviewing their logs.
- Rotating the shared secret (update Cloudflare and the project secret
  together, then publish).
