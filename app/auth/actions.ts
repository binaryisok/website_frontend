"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { activeSession, save } from "../../lib/api/active";
import { studyApi } from "../../lib/api/client";
import {
  firstInvalid,
  passwordError,
  validateCredentials,
} from "../../lib/credentials";
import { friendlyError } from "../../lib/errors";
import {
  firstUnconfirmed,
  onboardingFromForm,
  validateOnboarding,
} from "../../lib/onboarding";
async function block(message: string) {
  const deadline = message.match(/Restore before (\S+)$/)?.[1];
  const jar = await cookies();
  jar.delete("study-access");
  jar.delete("study-refresh");
  jar.set(
    "study-deletion",
    deadline && Number.isFinite(Date.parse(deadline))
      ? deadline
      : message.includes("window closed")
        ? "closed"
        : "pending",
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 86400,
    },
  );
}
export async function forgetDeadline() {
  (await cookies()).delete("study-deletion");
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
    const register = form.get("mode") === "register";
    if (register) {
      const onboarding = validateOnboarding(onboardingFromForm(form));
      const unconfirmed = firstUnconfirmed(onboarding);
      if (unconfirmed) return onboarding[unconfirmed] ?? "";
    }
    const errors = validateCredentials({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      register,
      adult: form.get("adult") === "on",
    });
    const invalid = firstInvalid(errors);
    if (invalid) return errors[invalid] ?? "";
    if (register) {
      const registration = await api.POST("/v1/auth/register", {
        body: { ...options.body, age_attested: true, client_surface: "web" },
      });
      if (!registration.data?.accepted)
        return friendlyError("register", registration);
    }
    if (form.get("mode") === "restore") {
      const restored = await api.POST("/v1/account/restore", options);
      if (!restored.response.ok) return friendlyError("restore", restored);
      (await cookies()).delete("study-deletion");
    }
    const result = await api.POST("/v1/auth/login", options);
    if (
      result.response.status === 403 &&
      result.error?.message.startsWith("Account scheduled for deletion")
    ) {
      await block(result.error.message);
      return "";
    }
    if (!result.data) return friendlyError("login", result);
    (await cookies()).delete("study-deletion");
    await save(result.data);
  } catch {
    return "Cannot reach the study service. Try again.";
  }
  redirect("/tutor");
}
export async function checkSession() {
  try {
    const active = await activeSession();
    if (active) return active.user.email;
  } catch {
    return null;
  }
  redirect("/auth");
}
export async function accountProfile() {
  try {
    const active = await activeSession();
    if (active) return { email: active.user.email, plan: active.user.plan };
  } catch {
    return null;
  }
  redirect("/auth");
}
export async function logout() {
  const jar = await cookies();
  try {
    const active = await activeSession();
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

export async function requestDeletion(_: string, form: FormData) {
  const invalid = passwordError(String(form.get("password") ?? ""));
  if (invalid) return invalid;
  try {
    const active = await activeSession();
    if (!active) return "Sign in again before deleting your account.";
    const api = studyApi();
    const body = {
      email: active.user.email,
      password: String(form.get("password")),
    };
    const verified = await api.POST("/v1/auth/login", { body });
    if (!verified.data) return friendlyError("delete", verified);
    const deletion = await api.DELETE("/v1/account", {
      headers: { Authorization: "Bearer " + verified.data.access_token },
    });
    if (!deletion.response.ok) return friendlyError("delete", deletion);
    // DELETE returns 204. Only the blocked login contains the database deadline.
    let message = "";
    try {
      const blocked = await api.POST("/v1/auth/login", { body });
      message = blocked.error?.message || "";
    } catch {
      /* Clear credentials even if the deadline lookup fails. */
    }
    await block(message);
  } catch {
    return "Cannot reach the study service. Try again.";
  }
  redirect("/auth");
}
