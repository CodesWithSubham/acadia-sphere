import type { Metadata } from "next";
import { UsersPage } from "./_components/users-client";

export const metadata: Metadata = { title: "Users and roles" };
export default function Page() {
  return <UsersPage />;
}
