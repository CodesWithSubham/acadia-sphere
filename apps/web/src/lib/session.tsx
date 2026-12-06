"use client";

import { hasPermission, type Permission } from "@acadia/permissions";
import type { UserRole } from "@acadia/types";
import { useToast } from "@acadia/ui";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { MOCK_USERS } from "./mock-data";

export interface Me {
  id: string;
  email: string;
  name: string;
  role: UserRole;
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
 * Frontend-only SessionProvider for UI preview.
 * Resolves a mock persona matching `initialRole` (derived from the `[role]` route segment).
 */
export function SessionProvider({
  initialRole = "student",
  children,
}: {
  initialRole?: UserRole;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [overrides, setOverrides] = useState<Partial<Record<UserRole, Me>>>({});

  const user = overrides[initialRole] ?? MOCK_USERS[initialRole];

  const reload = useCallback(async () => {
    // TODO: <Fetch authenticated user from GET /api/v1/me and update session state>
    setOverrides((prev) => ({ ...prev }));
  }, []);

  const signOut = useCallback(async () => {
    // TODO: <Call authClient.signOut() and clear server session cookies>
    toast.info("TODO: <Implement sign out>");
    router.replace("/login");
  }, [router, toast]);

  const value = useMemo<SessionValue>(
    () => ({
      user,
      can: (...perms) => perms.some((p) => hasPermission(user.role, p)),
      reload,
      signOut,
    }),
    [user, reload, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}
