import { studyApi } from "../../../lib/api/client";
import { activeSession } from "../../../lib/api/active";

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
    if (!result?.data)
      return new Response(
        result?.error?.message || "Sign in to export your data.",
        { status: result?.response.status || 401 },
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
