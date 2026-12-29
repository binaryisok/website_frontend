"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { session, studyApi } from "../../lib/api/client";
import type { paths } from "../../lib/api/schema";

async function save(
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
export async function authenticate(_: string, form: FormData) {
  try {
    const api = studyApi();
    const options = {
      body: {
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      },
    };
    if (form.get("mode") === "register") {
      const registration = await api.POST("/v1/auth/register", options);
      if (!registration.data?.accepted)
        return registration.error?.message || "Unable to register. Try again.";
    }
    const result = await api.POST("/v1/auth/login", options);
    if (!result.data)
      return result.error?.message || "Check your email and password.";
    await save(result.data);
  } catch {
    return "Cannot reach the study service. Try again.";
  }
  redirect("/tutor");
}
async function current() {
  const jar = await cookies();
  return session(
    studyApi(),
    jar.get("study-access")?.value,
    jar.get("study-refresh")?.value,
  );
}
export async function checkSession() {
  try {
    const active = await current();
    if (active?.tokens) await save(active.tokens);
    if (active) return active.user.email;
  } catch {
    return null;
  }
  redirect("/auth");
}
export async function logout() {
  const jar = await cookies();
  try {
    const active = await current();
    if (active)
      await studyApi().POST("/v1/auth/logout", {
        headers: { Authorization: "Bearer " + active.access },
      });
  } catch {
    /* Local sign-out must also work offline. */
  } finally {
    jar.delete("study-access");
    jar.delete("study-refresh");
  }
  redirect("/auth");
}

// Only the short-lived access token crosses into the browser for the auth frame.
export async function tutorAccess() {
  try {
    const active = await current();
    if (active?.tokens) await save(active.tokens);
    if (active) {
      const endpoint = new URL(
        "/v1/tutor",
        process.env.STUDY_SOCKET_ORIGIN ||
          process.env.STUDY_API_URL ||
          "http://127.0.0.1:3001",
      );
      endpoint.protocol =
        endpoint.protocol === "https:" || endpoint.protocol === "wss:"
          ? "wss:"
          : "ws:";
      return {
        email: active.user.email,
        url: endpoint.href,
        token: active.access,
      };
    }
  } catch {
    return null;
  }
  redirect("/auth");
}
