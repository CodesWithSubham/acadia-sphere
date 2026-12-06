import { OrbitRings } from "@acadia/ui";
import type { ReactNode } from "react";
import { Wordmark } from "./logo";

/** Two-column sign-in layout: the form on the left (where the eye starts), a quiet statement of purpose on the right. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <main id="main" className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <Wordmark />
        <div className="my-auto w-full max-w-104 py-12">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-2 text-[15px] text-ink-2">{subtitle}</p>
          ) : null}
          <div className="mt-8">{children}</div>
          {footer ? (
            <div className="mt-6 text-sm text-ink-2">{footer}</div>
          ) : null}
        </div>
        <p className="text-xs text-ink-3">
          Bengal Institute of Technology · Academic year 2026–27
        </p>
      </main>
      <aside
        aria-hidden
        className="relative hidden overflow-hidden border-l border-line bg-brand-soft lg:flex lg:items-center lg:justify-center"
      >
        <div className="max-w-sm px-10">
          <OrbitRings
            size={200}
            rings={[
              {
                label: "Attendance",
                fraction: 0.82,
                display: "82%",
                detail: "Above the 75% line",
              },
              {
                label: "CGPA",
                fraction: 0.74,
                display: "7.4",
                detail: "Out of 10",
              },
              {
                label: "Placement readiness",
                fraction: 0.61,
                display: "61",
                detail: "Skills you can still close",
              },
            ]}
          />
          <p className="mt-8 font-display text-2xl font-semibold leading-snug text-brand-text">
            Your semester, with the arithmetic done for you.
          </p>
          <p className="mt-2 text-sm text-ink-2">
            Ask your course material questions, practise what you&apos;re weak
            at, and see where you stand before results do.
          </p>
          <p className="mt-6 text-xs text-ink-3">
            Illustration with sample numbers.
          </p>
        </div>
      </aside>
    </div>
  );
}
