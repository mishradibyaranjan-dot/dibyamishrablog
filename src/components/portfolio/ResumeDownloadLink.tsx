import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { trackEvent } from "@/lib/analytics";
import { downloadProtectedPdf, signInHref } from "@/lib/protected-download";

interface Props {
  location: string;
  className?: string;
  children: ReactNode;
  docKey?: string;
  filename?: string;
}

/** Download link for a sign-in protected PDF (the resume by default). */
export function ResumeDownloadLink({ location, className, children, docKey = "executive-summary", filename = "Dibya-Ranjan-Mishra-Executive-Summary.pdf" }: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <a
      href={signInHref("/about")}
      className={className}
      aria-busy={busy}
      onClick={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        if (docKey === "executive-summary") trackEvent("resume_download", { location });
        const result = await downloadProtectedPdf(docKey, filename);
        setBusy(false);
        if (result === "signin") {
          toast.info("Please sign in to download this document.");
          window.location.assign(signInHref(window.location.pathname));
        } else if (result === "failed") {
          toast.error("The download did not start. Please try again.");
        }
      }}
    >
      {children}
    </a>
  );
}
