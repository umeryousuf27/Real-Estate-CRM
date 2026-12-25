import Link from "next/link";

export default function NotFound() {
  return (
    <section style={{ paddingTop: 24 }}>
      <h1 className="h1">Lead not found</h1>
      <p className="muted" style={{ margin: "8px 0 20px" }}>
        This lead doesn’t exist or isn’t assigned to you.
      </p>
      <Link className="btn" href="/leads">
        Back to leads
      </Link>
    </section>
  );
}
