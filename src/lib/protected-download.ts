// Browser helper for documents served by /api/download/pdf, which requires a signed-in
// session. Plain links to that endpoint cannot carry the session, so every download
// button goes through here: signed-in visitors get the file, others are sent to sign in.
import { supabase } from "@/integrations/supabase/client";

export type ProtectedDownloadResult = "ok" | "signin" | "failed";

export async function downloadProtectedPdf(key: string, filename: string): Promise<ProtectedDownloadResult> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return "signin";
    const res = await fetch(`/api/download/pdf?key=${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) return "signin";
    if (!res.ok) return "failed";
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return "ok";
  } catch {
    return "failed";
  }
}

/** Sign-in address that returns the visitor to the page they were on. */
export function signInHref(returnPath: string): string {
  const safe = /^\/[^/]/.test(returnPath) ? returnPath : "/about";
  return `/auth?redirect=${encodeURIComponent(safe)}`;
}
