"use client";

import { Async, CardSkeleton } from "@/components/common";
import { useAssessmentDetailQuery, useAttemptStateQuery } from "@/hooks/queries";
import { useSession } from "@/lib/session";
import { AttemptRunner, type RunnerData } from "./attempt-runner";
import { ResultView } from "./result-view";
import type { AssessmentRow } from "../../../../_components/shared";

type AttemptState = Partial<RunnerData> & { attempt: RunnerData["attempt"]; resultAvailable?: boolean };

/**
 * One address for an attempt. While it is open the student sees the answering screen; once it is submitted (or timed
 * out) the same address shows the result. Staff always see the result, with marks they can adjust.
 */
export function AttemptPage({ assessmentId, attemptId }: { assessmentId: string; attemptId: string }) {
  const { user } = useSession();
  if (user.role !== "student") return <ResultView attemptId={attemptId} assessmentId={assessmentId} />;
  return <StudentAttempt assessmentId={assessmentId} attemptId={attemptId} />;
}

function StudentAttempt({ assessmentId, attemptId }: { assessmentId: string; attemptId: string }) {
  const state = useAttemptStateQuery<AttemptState>(attemptId);
  const assessment = useAssessmentDetailQuery<AssessmentRow>(assessmentId);
  return (
    <Async state={state} skeleton={<CardSkeleton rows={5} />}>
      {(s) =>
        s.attempt.status === "in_progress" && s.questions ? (
          <AttemptRunner assessmentId={assessmentId} title={assessment.data?.title ?? "Assessment"} data={{ attempt: s.attempt, questions: s.questions, responses: s.responses ?? [] }} onSubmitted={state.reload} />
        ) : (
          <ResultView attemptId={attemptId} assessmentId={assessmentId} />
        )
      }
    </Async>
  );
}
