import "server-only";
import createClient from "openapi-fetch";
import type { paths } from "./schema";

export function studyApi(
  baseUrl = process.env.STUDY_API_URL || "http://127.0.0.1:3001",
) {
  return createClient<paths>({
    baseUrl,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
}

export async function session(
  api: ReturnType<typeof studyApi>,
  access?: string,
  refresh?: string,
) {
  const profile = (token: string) =>
    api.GET("/v1/auth/me", { headers: { Authorization: "Bearer " + token } });
  if (access) {
    const result = await profile(access);
    if (result.data) return { user: result.data, access };
    if (result.response.status !== 401) throw Error("Profile unavailable");
  }
  if (!refresh) return null;
  const renewed = await api.POST("/v1/auth/refresh", {
    body: { refresh_token: refresh },
  });
  if (!renewed.data) {
    if (renewed.response.status === 401) return null;
    throw Error("Refresh unavailable");
  }
  const tokens = renewed.data;
  const result = await profile(tokens.access_token);
  if (!result.data) throw Error("Profile unavailable");
  return { user: result.data, access: tokens.access_token, tokens };
}
