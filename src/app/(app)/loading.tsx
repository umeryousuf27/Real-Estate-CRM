// Instant skeleton shown while a route segment's server data streams in (Next App Router loading.js).
// Covers every (app) page; it renders inside the already-painted AppShell.
export default function Loading() {
  return (
    <div style={{ display: "grid", gap: 18 }} aria-hidden>
      <div style={{ display: "grid", gap: 10 }}>
        <div className="sk" style={{ height: 30, width: 180 }} />
        <div className="sk" style={{ height: 14, width: 120, opacity: 0.6 }} />
      </div>
      <div className="panel" style={{ display: "grid", gap: 12 }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div className="sk" style={{ height: 18, width: 18, borderRadius: 4 }} />
            <div className="sk" style={{ height: 16, flex: 1, maxWidth: 260 }} />
            <div className="sk" style={{ height: 16, width: 90, opacity: 0.7 }} />
            <div className="sk" style={{ height: 16, width: 60, opacity: 0.5 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
