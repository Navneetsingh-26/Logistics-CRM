/** The dark page with one white card, used by the login and password pages. */
export function AuthCard({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-ink-900 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-7">
        <h1>{title}</h1>
        {intro && <p className="mt-1 mb-6 text-sm text-ink-600">{intro}</p>}
        {children}
      </div>
    </main>
  );
}
