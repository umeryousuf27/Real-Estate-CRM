"use client"; // Error boundaries must be Client Components.

// Replaces the root layout when the root itself throws, so it ships its own <html>/<body> and
// inline styles — global CSS and the theme cookie do not reach it (Next App Router global-error).
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const message = error instanceof Error ? error.message : "The app hit an unexpected error.";
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0d0d0d", color: "#f5f1e6", fontFamily: "system-ui, sans-serif" }}>
        <title>Something went wrong · Provia CRM</title>
        <div style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, margin: "0 0 10px" }}>Something went wrong</h1>
          <p style={{ color: "#9a917f", margin: "0 0 20px" }}>{message}</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ background: "#d4af37", color: "#0d0d0d", border: 0, borderRadius: 8, padding: "10px 18px", fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
