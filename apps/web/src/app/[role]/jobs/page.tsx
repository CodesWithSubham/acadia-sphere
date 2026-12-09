import type { Metadata } from "next";
import { JobsPage } from "./_components/jobs-client";

export const metadata: Metadata = { title: "AI jobs and activity" };
export default function Page() {
  return <JobsPage />;
}
