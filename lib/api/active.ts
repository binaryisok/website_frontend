import "server-only";
import type { paths } from "./schema";
import { cookies } from "next/headers";
import { session, studyApi } from "./client";
export async function activeSession() {
  const jar = await cookies();
  const active = await session(
    studyApi(),
    jar.get("study-access")?.value,
    jar.get("study-refresh")?.value,
  );
  if (active?.tokens) await save(active.tokens);
  return active ? { user: active.user, access: active.access } : null;
}
export async function save(
  tokens: paths["/v1/auth/login"]["post"]["responses"][200]["content"]["application/json"],
) {
  const jar = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
  jar.set("study-access", tokens.access_token, options);
  jar.set("study-refresh", tokens.refresh_token, options);
}
