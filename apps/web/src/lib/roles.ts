import { navFor } from "@acadia/permissions";
import type { UserRole } from "@acadia/types";

/** URL segment per role. One Next.js app serves all four; the segment only decides which dashboard and nav to show. */
export const ROLE_SLUG: Record<UserRole, string> = {
  student: "student",
  faculty: "faculty",
  institution_admin: "admin",
  placement_officer: "officer",
};
export const SLUG_ROLE: Record<string, UserRole> = Object.fromEntries(
  Object.entries(ROLE_SLUG).map(([role, slug]) => [slug, role as UserRole]),
);

export const ROLE_LABEL: Record<UserRole, string> = {
  student: "Student",
  faculty: "Faculty",
  institution_admin: "Administrator",
  placement_officer: "Placement officer",
};

export const roleHome = (role: UserRole) => `/${ROLE_SLUG[role]}`;

/** Role-aware navigation with real hrefs (the permissions package keeps them relative to the role's home). */
export function navItems(role: UserRole) {
  return navFor(role).map((n) => ({
    ...n,
    href: `${roleHome(role)}${n.href}`,
  }));
}

/**
 * Notifications store links written by the backend (`/documents`, `/student/twin`, `/admin/grievances/ID`).
 * A link that already starts with a role segment is used as is when it is the viewer's own; anything else is
 * mapped onto the viewer's role home. Only same-site relative paths are ever returned.
 */
export function resolveLink(
  link: string | null | undefined,
  role: UserRole,
): string | null {
  if (
    !link ||
    !link.startsWith("/") ||
    link.startsWith("//") ||
    link.includes("\\")
  )
    return null;
  const first = link.split("/")[1] ?? "";
  if (first in SLUG_ROLE)
    return SLUG_ROLE[first] === role
      ? link
      : `${roleHome(role)}/${link.split("/").slice(2).join("/")}`.replace(
          /\/$/,
          "",
        );
  return `${roleHome(role)}${link}`;
}
