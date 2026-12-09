import type { Metadata } from "next";
import { AuditPage } from "./_components/audit-client";

export const metadata: Metadata = { title: "Audit log" };
export default function Page() {
  return <AuditPage />;
}
