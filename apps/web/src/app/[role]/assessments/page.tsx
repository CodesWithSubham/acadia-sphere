import type { Metadata } from "next";
import { AssessmentsPage } from "./_components/assessments-client";

export const metadata: Metadata = { title: "Assessments" };
export default function Page() {
  return <AssessmentsPage />;
}
