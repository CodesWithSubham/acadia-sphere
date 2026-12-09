"use client";

import { useSession } from "@/lib/session";
import { AdminDashboard } from "./_components/admin";
import { FacultyDashboard } from "./_components/faculty";
import { OfficerDashboard } from "./_components/officer";
import { StudentDashboard } from "./_components/student";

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
