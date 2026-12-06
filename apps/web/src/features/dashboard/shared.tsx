"use client";

import { Card } from "@acadia/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { useSession } from "@/lib/session";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export function Welcome({ subtitle }: { subtitle?: ReactNode }) {
  const { user } = useSession();
  // “Dr. Meera Banerjee” should be greeted as Dr. Banerjee-style text, not “Dr.”: use the first word that isn't a title.
  const first =
    user.name.split(" ").find((w) => !/^(dr|prof|mr|mrs|ms)\.?$/i.test(w)) ??
    user.name;
  return (
    <div className="mb-7">
      <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight sm:text-[34px]">
        {greeting()}, {first}
      </h1>
      {subtitle ? (
        <p className="mt-1.5 text-[15px] text-ink-2">{subtitle}</p>
      ) : null}
    </div>
  );
}

export interface AttentionItem {
  key: string;
  count: number;
  /** What the number counts, said so it reads as a sentence: “complaints are waiting for review”. */
  text: string;
  href: string;
  tone?: "warn" | "danger";
}

/** A short list of things that need a person, only shown when there are any. */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  const open = items.filter((i) => i.count > 0);
  if (open.length === 0)
    return (
      <p className="px-5 py-4 text-sm text-ink-2">
        Nothing is waiting for you right now.
      </p>
    );
  return (
    <ul className="divide-y divide-line">
      {open.map((i) => (
        <li key={i.key}>
          <Link
            href={i.href}
            className="flex items-center gap-4 px-5 py-3 text-sm hover:bg-surface-2 focus-visible:bg-surface-2"
          >
            <span
              className={`min-w-8 text-right font-display text-xl font-semibold tabular-nums ${i.tone === "danger" ? "text-danger-text" : "text-warn-text"}`}
            >
              {i.count}
            </span>
            <span className="text-ink">{i.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return (
    <Card className="mb-5">
      <section
        aria-label="Summary"
        className="grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:grid-cols-4"
      >
        {children}
      </section>
    </Card>
  );
}
