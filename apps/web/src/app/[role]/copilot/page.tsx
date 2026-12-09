import type { Metadata } from "next";
import { CopilotPage } from "./_components/copilot-client";

export const metadata: Metadata = { title: "Academic Copilot" };
export default function Page() {
  return <CopilotPage />;
}
