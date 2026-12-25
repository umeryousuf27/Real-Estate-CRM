// Placeholder: this page is built in its own phase.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <h1 className="h1">Lead {id}</h1>;
}
