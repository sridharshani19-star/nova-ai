import { useParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { NAV } from "../lib/nav.ts";
import { Card, NovaOrb } from "../components/ui.tsx";

export default function Planned() {
  const { slug } = useParams();
  const item = NAV.find((n) => n.slug === slug && !n.built);
  if (!item) return <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">Page not found</h1></Card>;
  return (
    <Card className="mx-auto mt-10 max-w-xl space-y-3 text-center">
      <div className="flex justify-center"><NovaOrb size={64} /></div>
      <h1 className="text-2xl font-bold">{item.label}</h1>
      <p className="text-sm text-muted">{item.blurb}</p>
      <div className="rounded-xl border border-line p-3 text-left text-sm"><div className="mb-1 font-semibold">What is needed to switch this on</div>
        <ul className="list-disc space-y-1 pl-5 text-muted"><li>The Firebase <b>Blaze</b> (pay-as-you-go) plan, so a secure server function can run.</li><li>An AI provider account and API key, stored as a server secret (never in the app).</li><li>Provider limits and costs apply. Nothing here is simulated.</li></ul></div>
      <p className="text-xs text-muted">Until then you can use <Link className="underline" to="/classroom">Learning Classroom</Link> (your own material), <Link className="underline" to="/practice">Practice Zone</Link> and <Link className="underline" to="/mocks">Mock Examinations</Link> with your own questions.</p>
    </Card>
  );
}
