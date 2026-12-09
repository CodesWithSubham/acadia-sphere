import type { Metadata } from "next";
import { StudentDetail } from "./_components/student-detail-client";

export const metadata: Metadata = { title: "Student" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StudentDetail id={id} />;
}
