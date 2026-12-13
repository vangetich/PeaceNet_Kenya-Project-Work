import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--canvas)] text-[var(--ink)] p-6">
      <div className="max-w-md w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4">
        <p className="text-xs font-mono uppercase tracking-wider text-[var(--ink-muted)]">
          PeaceNet Kenya · 404
        </p>
        <h1 className="font-serif text-2xl font-semibold text-[var(--ink)]">
          Page not found
        </h1>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          The observatory view or field record you requested could not be located. Return to the Peace Observatory to continue.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90 transition-opacity"
          >
            Return to Peace Observatory
          </Link>
        </div>
      </div>
    </main>
  );
}
