"use client"; // Error boundaries must be Client Components.
import { useEffect } from "react";

// Wraps every (app) route segment. A thrown render/data error lands here instead of a blank screen;
// retry() re-runs the failed segment on the server.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const message = error instanceof Error ? error.message : "Something went wrong while loading this page.";

  return (
    <div className="panel" style={{ maxWidth: 440, margin: "48px auto", textAlign: "center", display: "grid", gap: 14 }} role="alert">
      <h1 className="h1">Something went wrong</h1>
      <p style={{ color: "var(--muted)", margin: 0 }}>{message}</p>
      <div>
        <button type="button" className="btn primary" onClick={() => retry()}>
          Try again
        </button>
      </div>
    </div>
  );
}
