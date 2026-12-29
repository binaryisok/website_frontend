"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { authenticate } from "./actions";
export default function Auth() {
  const [register, toggle] = useState(false);
  const [error, action, pending] = useActionState(authenticate, "");
  return (
    <main className="mx-auto max-w-md">
      <Link href="/" className="underline">
        ← Study desk
      </Link>
      <h1>{register ? "Create account" : "Sign in"}</h1>
      <p>Use your study account to open the tutor.</p>
      <form action={action} className="my-6 grid gap-5">
        <input
          type="hidden"
          name="mode"
          value={register ? "register" : "login"}
        />
        <label>
          Email
          <input
            required
            type="email"
            name="email"
            maxLength={254}
            autoComplete="email"
            className="panel mt-1 w-full"
          />
        </label>
        <label>
          Password (12–128 characters)
          <input
            required
            type="password"
            name="password"
            minLength={12}
            maxLength={128}
            autoComplete={register ? "new-password" : "current-password"}
            className="panel mt-1 w-full"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={pending}>
          {pending ? "Connecting…" : register ? "Create account" : "Sign in"}
        </button>
      </form>
      <button
        disabled={pending}
        type="button"
        className="border-0 p-0 underline"
        onClick={() => toggle(!register)}
      >
        {register ? "Use existing account" : "Create an account"}
      </button>
    </main>
  );
}
