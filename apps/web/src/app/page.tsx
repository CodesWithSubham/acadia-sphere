"use client";

import { Skeleton } from "@acadia/ui";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Landing route: send people to their own role's dashboard (or to sign in). */
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    // TODO: <Check GET /api/v1/me and redirect authenticated users to roleHome(user.role)>
    router.replace("/login");
  }, [router]);

  return (
    <main
      id="main"
      className="mx-auto max-w-md space-y-3 px-6 py-24"
      aria-busy="true"
    >
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-4 w-64" />
    </main>
  );
}
