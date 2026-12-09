import type { Metadata } from "next";
import { AssessmentDetail } from "./_components/assessment-detail";

export const metadata: Metadata = { title: "Assessment" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AssessmentDetail id={id} />;
}
