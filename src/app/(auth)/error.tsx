"use client"; // Error boundaries must be Client Components.
import { useEffect } from "react";

export default function AuthError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="panel" style={{ maxWidth: 400, margin: "64px auto", textAlign: "center", display: "grid", gap: 14 }} role="alert">
      <h1 className="h1">Something went wrong</h1>
      <p style={{ color: "var(--muted)", margin: 0 }}>Please try again.</p>
      <div>
        <button type="button" className="btn primary" onClick={() => retry()}>
          Try again
        </button>
      </div>
    </div>
  );
}
