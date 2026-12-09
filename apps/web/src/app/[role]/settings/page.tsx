import type { Metadata } from "next";
import { SettingsPage } from "./_components/settings-client";

export const metadata: Metadata = { title: "Policies and settings" };
export default function Page() {
  return <SettingsPage />;
}
