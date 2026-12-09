import type { Metadata } from "next";
import { AttemptPage } from "./_components/attempt-page";

export const metadata: Metadata = { title: "Attempt" };
export default async function Page({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const { id, attemptId } = await params;
  return <AttemptPage assessmentId={id} attemptId={attemptId} />;
}
