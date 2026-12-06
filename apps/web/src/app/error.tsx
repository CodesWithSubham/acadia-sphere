"use client";

import { Button } from "@acadia/ui";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="mx-auto max-w-md px-6 py-28 text-center">
      <h1 className="font-display text-3xl font-semibold">
        Something broke on this page
      </h1>
      <p className="mt-2 text-ink-2">
        Your data is safe. Reload the page; if it keeps happening, tell your
        administrator what you were doing.
      </p>
      <Button className="mt-6" onClick={reset}>
        Reload the page
      </Button>
    </main>
  );
}
