// Server-only helper used by public API routes to restrict cross-origin abuse.
const PUBLIC_SITE_HOSTS = ["www.dibyamishra.co.in", "dibyamishra.co.in"];

export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin") ?? request.headers.get("referer");
  if (!origin) return false;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const selfHost = new URL(request.url).host;
  if (host === selfHost) return true;
  // Behind a gateway the site sees its hosting address, while browsers send
  // the public address, so the public addresses are named explicitly.
  if (PUBLIC_SITE_HOSTS.includes(host)) return true;
  return (
    host.endsWith(".lovable.app") ||
    host.endsWith(".lovable.dev") ||
    host.endsWith(".lovableproject.com") ||
    host === "dibyamishrablog.lovable.app"
  );
}

export function corsHeadersFor(request: Request, methods = "POST, OPTIONS"): Record<string, string> {
  const origin = request.headers.get("origin");
  const allowed = origin && isAllowedOrigin(request) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Vary": "Origin",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type",
  };
}
