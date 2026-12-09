"use client";

import type { UserRole } from "@acadia/types";
import { Skeleton } from "@acadia/ui";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { roleHome } from "@/lib/roles";

/** Landing route: send people to their own role's dashboard (or to sign in) via Better Auth. */
export default function Home() {
  const router = useRouter();
  const { data: session, isPending, error } = authClient.useSession();

  useEffect(() => {
    if (isPending) return;
    const role = (session?.user as { role?: UserRole } | undefined)?.role;
    if (role) {
      router.replace(roleHome(role));
    } else {
      router.replace(error ? "/login?error=unavailable" : "/login");
    }
  }, [isPending, session, error, router]);

  return (
    <main id="main" className="mx-auto max-w-md space-y-3 px-6 py-24" aria-busy="true">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-4 w-64" />
    </main>
  );
}
