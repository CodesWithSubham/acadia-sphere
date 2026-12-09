"use client";

import { Require } from "@/components/common";
import { useSession } from "@/lib/session";
import { OfficerPlacement } from "./officer-page";
import { StudentPlacement } from "./student-page";

export function PlacementPage() {
  const { user } = useSession();
  return user.role === "student" ? (
    <Require permission="placement:read_own">
      <StudentPlacement />
    </Require>
  ) : (
    <Require permission="placement:read_students">
      <OfficerPlacement />
    </Require>
  );
}
