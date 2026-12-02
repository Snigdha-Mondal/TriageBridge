export default function HomePage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        TriageBridge
      </h1>
      <p className="mt-2 text-slate-600">
        Phase 1 backend extraction pipeline active. Verification UI arrives in Phase 3.
      </p>
      <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        Prototype tool for structured triage handoff. Do not upload real identifying
        SSN/government IDs; data is processed ephemerally in memory and not stored.
      </p>
    </main>
  );
}
