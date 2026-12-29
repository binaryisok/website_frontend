import { workerSource } from "../../lib/offline";
export const dynamic = "force-static";
export function GET() {
  return new Response(workerSource(), {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      // Browsers check for a new worker on navigation; never serve a stale one.
      "Cache-Control": "no-cache",
    },
  });
}
