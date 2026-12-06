"use client";

import { Skeleton } from "@acadia/ui";
import { notFound, useParams, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { roleHome, SLUG_ROLE } from "@/lib/roles";
import { SessionProvider, useSession } from "@/lib/session";

function Loading() {
  return (
    <div
      className="mx-auto max-w-3xl space-y-4 px-6 py-16"
      aria-busy="true"
      aria-label="Loading"
    >
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-40" />
    </div>
  );
}

/** The URL's role segment must be the signed-in user's own role; anything else is sent to their own home. */
function RoleGuard({ slug, children }: { slug: string; children: ReactNode }) {
  const { user } = useSession();
  const router = useRouter();
  const mine = SLUG_ROLE[slug] === user.role;
  useEffect(() => {
    if (!mine) router.replace(roleHome(user.role));
  }, [mine, router, user.role]);
  if (!mine) return <Loading />;
  return <AppShell>{children}</AppShell>;
}

export default function RoleLayout({ children }: { children: ReactNode }) {
  const { role } = useParams<{ role: string }>();
  if (!(role in SLUG_ROLE)) notFound();
  return (
    <SessionProvider initialRole={SLUG_ROLE[role]} fallback={<Loading />}>
      <RoleGuard slug={role}>{children}</RoleGuard>
    </SessionProvider>
  );
}
