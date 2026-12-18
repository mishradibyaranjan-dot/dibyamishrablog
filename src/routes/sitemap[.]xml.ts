import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { indexResponse } from "@/lib/sitemap";

// Sitemap index: profile, projects, insights and jobs each have their own sitemap.
export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: async () => indexResponse() } },
});
