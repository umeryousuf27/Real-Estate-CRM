"use client";
// Placeholder sign-in so the foundation can be tested; the sign-in phase replaces it with the full design.
import { useState } from "react";
import { signInAction } from "@/features/auth/actions";

export default function Login() {
  const [error, setError] = useState<string>();
  return (
    <main style={{ maxWidth: 400, margin: "80px auto", padding: 20 }} className="panel">
      <h1 className="h1">Sign in</h1>
      <form
        className="dlg-form"
        style={{ marginTop: 16 }}
        action={async (fd) => {
          const r = await signInAction({ email: String(fd.get("email")), password: String(fd.get("password")) });
          if (r && !r.ok) setError(r.error.message);
        }}
      >
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {error && <p className="err">{error}</p>}
        <button className="btn primary">Sign in</button>
      </form>
    </main>
  );
}
