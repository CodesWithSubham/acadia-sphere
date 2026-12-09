"use client";

import { useSession } from "@/lib/session";
import { ReviewPage } from "./review-page";
import { StudentAssessmentPage } from "./student-assessment";

/** Students get the "before you begin" page; faculty and administrators get the review-and-publish page. */
export function AssessmentDetail({ id }: { id: string }) {
  const { user } = useSession();
  return user.role === "student" ? <StudentAssessmentPage id={id} /> : <ReviewPage id={id} />;
}
