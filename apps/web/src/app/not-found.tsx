import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-md px-6 py-28 text-center">
      <h1 className="font-display text-3xl font-semibold">
        That page doesn&apos;t exist
      </h1>
      <p className="mt-2 text-ink-2">
        The link may be old, or the page may have moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-md bg-brand px-4 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-strong"
      >
        Go to your dashboard
      </Link>
    </main>
  );
}
