import type { Metadata } from "next";
import { PlacementPage } from "./_components/placement-client";

export const metadata: Metadata = { title: "Placement" };
export default function Page() {
  return <PlacementPage />;
}
