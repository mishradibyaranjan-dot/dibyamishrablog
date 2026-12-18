# Security architecture

Private engineering reference. Updated 18 Dec 2026.

```text
Visitor
  │  HTTPS only (HTTP → 301, HSTS 1 year)
  ▼
[Optional gateway you control: Cloudflare free plan or Caddy]
  │  adds X-DIAA-Origin-Token; firewall, bot and rate rules live here
  ▼
Lovable managed hosting (Cloudflare network)
  ▼
src/server.ts
  1. origin guard            refuse requests that skipped the gateway (when enforced)
  2. application handler
       src/start.ts          blocked-address check, scanner-path block, error page
       server functions      requireSupabaseAuth + admin role check per function
       /api/public/*         origin allowlist, input validation, own caller proof
       /api/public/cron/*    CRON_SECRET bearer
       /lovable/email/*      signed callbacks
  3. security headers        CSP, HSTS, frame denial, nosniff, referrer, permissions
  ▼
Lovable Cloud database       row-level protection on every table; roles in user_roles
Private file store           resume originals, no public read
```

## Controls and where they live

| Area | Control | Location |
| --- | --- | --- |
| Transport | HTTPS redirect, HSTS | hosting + `src/lib/security-headers.ts` |
| Headers | CSP (`frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, COOP; fail-fast validation at start-up | `src/lib/security-headers.ts`, applied in `src/server.ts` |
| Origin | shared-secret check, off by default | `src/lib/origin-guard*.ts`, `REVERSE_PROXY.md` |
| Abuse | blocked addresses, scanner-path block (24 h), critical alert email | `src/start.ts`, `src/lib/security-events.server.ts` |
| Access | sign-in middleware on every non-public server function; admin role checked server-side; role granted by database trigger to the owner only | `*.functions.ts`, `user_roles` |
| Admin MFA | jobs admin functions require an authenticator session | `src/lib/jobs` |
| Data | row-level protection on all public tables; server-only tables have no client policies | database |
| Files | resume originals quarantined in a private store; PDF structure checks; no malware scanner | `src/lib/career` |
| Forms | spam-domain and disposable-address rejection with general messages; newsletter sign-up confirmed by an emailed link before any issue is sent | `/api/public/contact`, `/api/public/newsletter` |
| AI | keys server-side only; evidence-only outputs; 60 interview requests per account per day; classification paused on failure | `src/lib/ai-gateway.server.ts`, `src/lib/jobs/classify.server.ts` |
| Outbound | job feeds from registered official sources; redirects checked against provider allowlists | `src/lib/jobs` |
| Monitoring | Security Center, security events, visitor audit, spam audit | `/admin/*` |
| Pipeline | dependency audit, visitor-tracking guard, theme lint, full test suite | `.github/workflows/security-scan.yml` |

## Automated security tests

| File | Covers |
| --- | --- |
| `src/lib/__tests__/origin-guard.test.ts` | off by default, missing/invalid/valid secret, exemptions, preview hosts, forged headers |
| `src/lib/__tests__/origin-guard-request.test.ts` | 403 on real requests, one audit record per caller, body preserved through the gateway path |
| `src/lib/__tests__/access-control-guard.test.ts` | every server function requires sign-in unless listed public; admin modules check the role; scheduled endpoints check their secret; gateway secret never referenced client-side |
| `src/lib/__tests__/security-headers.test.ts` | header set, misconfiguration detection, identifying headers removed |
| `src/lib/__tests__/security-center.test.ts` | Green/Amber/Red rules, unavailable sources never guessed |
| `src/lib/career/files.test.ts` | upload type and PDF safety restrictions |

Run with `bunx vitest run`.
