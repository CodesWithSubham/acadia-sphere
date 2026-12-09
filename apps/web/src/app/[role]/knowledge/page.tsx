import type { Metadata } from "next";
import { KnowledgePage } from "./_components/knowledge-client";

export const metadata: Metadata = { title: "Knowledge map" };
export default function Page() {
  return <KnowledgePage />;
}
