import type { Metadata } from "next";
import { DiagnosticsPage } from "./_components/diagnostics-client";

export const metadata: Metadata = { title: "Learning analytics" };
export default function Page() {
  return <DiagnosticsPage />;
}
