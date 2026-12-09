import type { Metadata } from "next";
import { DocumentsPage } from "./_components/documents-client";

export const metadata: Metadata = { title: "Documents" };
export default function Page() {
  return <DocumentsPage />;
}
