import { appleAppSiteAssociation } from "@/lib/app-links";

// Read by phones to decide whether activelyskin.com links may open the
// Actively app (lib/app-links.ts). 404 until its setting is filled in.
export const dynamic = "force-dynamic";

export function GET() {
  const body = appleAppSiteAssociation();
  if (!body) return new Response("Not found", { status: 404 });
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
