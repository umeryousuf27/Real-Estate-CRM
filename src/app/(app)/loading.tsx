import { SandLoader } from "@/components/flagline/sand-loader";

// Shown while a route segment's server data streams in (Next App Router loading.js).
// Covers every (app) page; it renders inside the already-painted AppShell.
export default function Loading() {
  return (
    <div style={{ display: "grid", placeItems: "center", gap: 12, minHeight: "50vh" }}>
      <SandLoader size={48} />
      <span className="note" aria-hidden>
        Loading…
      </span>
    </div>
  );
}
