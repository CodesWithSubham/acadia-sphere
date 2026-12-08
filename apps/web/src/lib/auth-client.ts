"use client";

import { ac, acRoles } from "@acadia/permissions";
import { adminClient, customSessionClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { API_BASE_URL } from "./api";

/**
 * Official Better Auth React client talking directly to the Express API.
 * Uses `adminClient` (with shared `ac` & `acRoles`) and `customSessionClient`
 * so `authClient.useSession()` provides typed user, role, and profile data.
 */
export const authClient = createAuthClient({
  baseURL: API_BASE_URL,
  fetchOptions: { credentials: "include" },
  plugins: [
    adminClient({ ac, roles: acRoles }),
    customSessionClient(),
  ],
});
