import type { NextRequest } from "next/server";

import { indexingEnabled } from "@/lib/public/site";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  const response = await updateSession(request);

  // Closed deployment: also say it in a header, which wins over page metadata.
  if (!indexingEnabled()) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}

export const config = {
  // Node.js runtime: Amplify SSR does not support Edge middleware.
  runtime: "nodejs",
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?|ico)$).*)",
      // Server Action calls (POST with this header) skip the middleware.
      // In the production build the Node.js middleware clones the request
      // body, and for uploads of about 0.5 MB and more that races with the
      // action: the file is missing when the action runs (found in the
      // capture flow, Welle 2). Every action checks access itself
      // (requireOwnedEvent, requireOwnedProfileId, requireFounder, ...) and
      // refreshes the session through its own client, so no check moves here.
      missing: [{ type: "header", key: "next-action" }],
    },
  ],
};
