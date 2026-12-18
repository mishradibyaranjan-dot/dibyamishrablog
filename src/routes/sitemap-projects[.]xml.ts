import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { sectionResponse } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap-projects.xml")({
  server: { handlers: { GET: async () => sectionResponse("projects") } },
});
