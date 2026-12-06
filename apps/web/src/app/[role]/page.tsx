"use client";

import { AdminDashboard } from "@/features/dashboard/admin";
import { FacultyDashboard } from "@/features/dashboard/faculty";
import { OfficerDashboard } from "@/features/dashboard/officer";
import { StudentDashboard } from "@/features/dashboard/student";
import { useSession } from "@/lib/session";

export default function RoleHome() {
  const { user } = useSession();
  switch (user.role) {
    case "student":
      return <StudentDashboard />;
    case "faculty":
      return <FacultyDashboard />;
    case "institution_admin":
      return <AdminDashboard />;
    case "placement_officer":
      return <OfficerDashboard />;
  }
}
