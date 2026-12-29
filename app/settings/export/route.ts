import { studyApi } from "../../../lib/api/client";
import { activeSession } from "../../../lib/api/active";
import { friendlyError } from "../../../lib/errors";

const MISSING = friendlyError("export", { response: { status: 401 } });

async function download(request?: Request) {
  try {
    const api = studyApi();
    const options = {
      parseAs: "stream" as const,
      signal: AbortSignal.timeout(120000),
    };
    const result = await (async () => {
      if (request) {
        const form = await request.formData();
        return api.POST("/v1/account/export", {
          ...options,
          body: {
            email: String(form.get("email")).trim(),
            password: String(form.get("password")),
          },
        });
      }
      const active = await activeSession();
      if (active)
        return api.GET("/v1/account/export", {
          ...options,
          headers: { Authorization: "Bearer " + active.access },
        });
    })();
    if (!result) return new Response(MISSING, { status: 401 });
    if (!result.data)
      return new Response(
        friendlyError(request ? "password-export" : "export", result),
        { status: result.response.status },
      );
    return new Response(result.data, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="account.json"',
      },
    });
  } catch {
    return new Response("Export unavailable. Please try again.", {
      status: 502,
    });
  }
}
export function GET() {
  return download();
}
export function POST(request: Request) {
  return download(request);
}
