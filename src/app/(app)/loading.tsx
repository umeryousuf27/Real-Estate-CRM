import { SandLoader } from "@/components/flagline/sand-loader";

// Shown while a route segment's server data streams in (Next App Router loading.js).
// Covers every (app) page; it renders inside the already-painted AppShell.
export default function Loading() {
  return (
    <div className="page-loader">
      <SandLoader size={48} />
    </div>
  );
}
