import type { Metadata } from "next";
import { TwinPage } from "./_components/twin-client";

export const metadata: Metadata = { title: "Semester Digital Twin" };
export default function Page() {
  return <TwinPage />;
}
