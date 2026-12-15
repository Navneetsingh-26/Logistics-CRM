"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="px-5 py-16 text-center">
      <h1>Something went wrong</h1>
      <p className="mt-2 text-sm text-ink-600">The page could not load. The database may be off or waking up.</p>
      <button type="button" className="btn mt-5" onClick={reset}>Try again</button>
    </main>
  );
}
