import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <svg width="40" height="60" viewBox="12 12 76 114" aria-hidden className="text-primary">
        <path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="square" />
        <circle cx="50" cy="104" r="5.25" fill="var(--brand-accent)" />
      </svg>
      <h1 className="mt-8 text-3xl">This page isn&apos;t here</h1>
      <p className="mt-3 max-w-sm text-ink-muted">It may have been moved, renamed or is no longer available.</p>
      <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-medium text-bg hover:bg-primary-deep">
        Back to home
      </Link>
    </main>
  );
}
