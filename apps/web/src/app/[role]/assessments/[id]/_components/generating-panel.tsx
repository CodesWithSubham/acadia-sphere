"use client";

import { Alert, Button, Card, CardBody, Spinner, useToast } from "@acadia/ui";
import { RefreshCw } from "lucide-react";
import { useAssessmentMutation } from "@/hooks/queries";
import { api } from "@/lib/api";
import type { AssessmentRow } from "../../_components/shared";

/** Shown instead of the questions while the worker drafts them, or when drafting failed. */
export function GeneratingPanel({ a, onRetry }: { a: AssessmentRow; onRetry: () => void }) {
  const toast = useToast();
  const retry = useAssessmentMutation(async () => {
    const r = await api.post(`/assessments/${a.id}/retry`);
    toast.success("Trying again");
    onRetry();
    return r;
  });

  if (a.status === "failed") {
    return (
      <Alert tone="danger" title="The questions couldn’t be generated">
        <p>{a.generation.error ?? "Something went wrong while drafting the questions."}</p>
        {retry.error ? <p className="mt-2">{retry.error.message}</p> : null}
        <p className="mt-2 text-ink-2">Trying again often works. If it keeps failing, choose a broader topic or check that the subject has documents that finished indexing.</p>
        <div className="mt-3">
          <Button size="sm" variant="secondary" loading={retry.busy} onClick={() => void retry.run()}>
            <RefreshCw size={14} aria-hidden /> Try again
          </Button>
        </div>
      </Alert>
    );
  }
  return (
    <Card>
      <CardBody className="flex items-start gap-4" role="status" aria-live="polite">
        <Spinner size={22} label="Generating" />
        <div>
          <h2 className="text-base font-semibold text-ink">Drafting {a.requestedCount} question{a.requestedCount === 1 ? "" : "s"} from your documents</h2>
          <p className="mt-1 text-sm text-ink-2">This usually takes under a minute. You can leave this page; the draft will be waiting in your list. This page refreshes on its own.</p>
        </div>
      </CardBody>
    </Card>
  );
}
