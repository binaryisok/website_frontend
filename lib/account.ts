// View model for the Account screen (Stitch 12-account, J8-02). The backend
// profile (/v1/auth/me) carries only email, role and plan, so the design's
// name, phone and Google rows are derived from or left out for that profile.
export type Plan = "free" | "pro";

/** Up to two initials from the email's local part, split on . _ - and +. */
export function initials(email: string) {
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._+-]+/).filter((p) => /[a-z0-9]/i.test(p));
  const letters =
    parts.length > 1
      ? parts[0][0] + parts[1][0]
      : (parts[0] ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 2);
  return letters.toUpperCase() || "?";
}

export function planLabel(plan: Plan) {
  return plan === "pro" ? "Pro plan" : "Free plan";
}
