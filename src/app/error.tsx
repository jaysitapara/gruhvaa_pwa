"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <h1 className="text-3xl">Something went wrong</h1>
      <p className="mt-3 max-w-sm text-ink-muted">Please try again. If the problem continues, contact the studio.</p>
      <button onClick={reset} className="mt-8 inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-medium text-bg hover:bg-primary-deep">
        Try again
      </button>
    </main>
  );
}
