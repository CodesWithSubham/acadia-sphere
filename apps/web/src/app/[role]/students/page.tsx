import type { Metadata } from "next";
import { StudentsPage } from "./_components/students-client";

export const metadata: Metadata = { title: "Students" };
export default function Page() {
  return <StudentsPage />;
}
