import type { Metadata } from "next";
import { StructurePage } from "./_components/structure-client";

export const metadata: Metadata = { title: "Academic structure" };
export default function Page() {
  return <StructurePage />;
}
