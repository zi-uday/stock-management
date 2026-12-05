"use client";

import { useActionState } from "react";
import { login } from "@/lib/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4" style={{ ["--accent" as string]: "#16181b" }}>
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" autoFocus required className="field" />
      </div>
      {state?.error && <p className="text-sm text-out" role="alert">{state.error}</p>}
      <button className="btn-primary w-full h-11" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
