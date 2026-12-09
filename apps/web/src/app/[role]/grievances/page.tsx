import type { Metadata } from "next";
import { GrievancesPage } from "./_components/grievances-client";

export const metadata: Metadata = { title: "Grievances" };
export default function Page() {
  return <GrievancesPage />;
}
