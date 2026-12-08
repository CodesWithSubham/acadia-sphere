"use client";

import { hasPermission, type Permission } from "@acadia/permissions";
import type { UserRole } from "@acadia/types";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { UNAUTHENTICATED_EVENT } from "./api";
import { authClient } from "./auth-client";

export interface Me {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  active?: boolean;
  rollNumber: string | null;
  semester: number | null;
  phone: string | null;
  bio: string | null;
  department: { id: string; name: string; code: string } | null;
  course: { id: string; name: string; code: string } | null;
}

interface SessionValue {
  user: Me;
  can: (...permissions: Permission[]) => boolean;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error("useSession must be used inside <SessionProvider>");
  return v;
}

/**
 * Uses Better Auth's `authClient.useSession()` directly for authentication, role, and profile data.
 * Redirects anonymous visitors to `/login`. Real enforcement stays on the API.
 */
export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: session, isPending, error, refetch } = authClient.useSession();

  const toLogin = useCallback(() => router.replace(`/login?next=${encodeURIComponent(pathname)}`), [router, pathname]);

  const user = (session?.user as Me | undefined) ?? null;

  useEffect(() => {
    if (!isPending && !user && !error) {
      toLogin();
    }
  }, [isPending, user, error, toLogin]);

  useEffect(() => {
    const h = () => toLogin();
    window.addEventListener(UNAUTHENTICATED_EVENT, h);
    return () => window.removeEventListener(UNAUTHENTICATED_EVENT, h);
  }, [toLogin]);

  const signOut = useCallback(async () => {
    await authClient.signOut().catch(() => undefined);
    queryClient.clear();
    router.replace("/login");
  }, [queryClient, router]);

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const value = useMemo<SessionValue | null>(
    () =>
      user && user.active !== false
        ? {
            user,
            can: (...perms) => perms.some((p) => hasPermission(user.role, p)),
            reload,
            signOut,
          }
        : null,
    [user, reload, signOut],
  );

  if (error || (user && user.active === false)) {
    const disabled = user?.active === false;
    return (
      <div className="mx-auto mt-24 max-w-md px-6 text-center" role="alert">
        <h1 className="font-display text-xl font-semibold">
          {disabled ? "This account can’t sign in" : "We couldn't load your account"}
        </h1>
        <p className="mt-2 text-sm text-ink-2">
          {disabled ? "This account has been deactivated. Contact your administrator." : (error?.message ?? "Please try again.")}
        </p>
        <button
          type="button"
          className="mt-4 rounded-md border border-line-strong px-4 py-2 text-sm"
          onClick={() => (disabled ? void signOut() : void reload())}
        >
          {disabled ? "Back to sign in" : "Try again"}
        </button>
      </div>
    );
  }
  if (!value) return <>{fallback}</>;
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
