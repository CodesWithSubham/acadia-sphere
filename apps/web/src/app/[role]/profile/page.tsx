import type { Metadata } from "next";
import { ProfilePage } from "./_components/profile-client";

export const metadata: Metadata = { title: "Your profile" };
export default function Page() {
  return <ProfilePage />;
}
