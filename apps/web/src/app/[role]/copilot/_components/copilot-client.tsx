"use client";

import { Alert, Badge, Button, Card, ConfirmDialog, Input, Select, Skeleton, Spinner, useToast } from "@acadia/ui";
import { cn } from "cn";
import { MessageSquarePlus, Pencil, SendHorizontal, Square, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnswerText } from "@/components/answer-text";
import { Require } from "@/components/common";
import {
  useConversationsQuery,
  useCopilotSuggestionsQuery,
  useDeleteConversationMutation,
  useRenameConversationMutation,
  useSubjectsQuery,
} from "@/hooks/queries";
import { api, ApiError } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { streamCopilot, type CitationView, type CopilotMessageView } from "@/lib/stream";
import { useCopilotStore, type CopilotUiMessage as UiMessage } from "@/stores";

interface ConversationRow {
  id: string;
  title: string;
  subjectId: string | null;
  lastMessageAt: string;
  messageCount: number;
}
interface ConversationDetail {
  id: string;
  title: string;
  subjectId: string | null;
  messages: CopilotMessageView[];
  citationsRedacted: number;
}
interface SubjectRow {
  id: string;
  name: string;
  code: string;
}
interface Suggestion {
  question: string;
  subjectId: string;
  subjectName: string;
}

const GROUNDING_NOTE: Record<string, { tone: "warn" | "danger"; text: string }> = {
  no_context: { tone: "warn", text: "Not found in your course material" },
  unverified: { tone: "warn", text: "Some statements couldn’t be matched to a source" },
  blocked: { tone: "danger", text: "Declined" },
  error: { tone: "danger", text: "Couldn’t answer" },
};

export function CopilotPage() {
  const toast = useToast();
  const list = useConversationsQuery<ConversationRow[]>({ pageSize: 50 });
  const subjects = useSubjectsQuery<SubjectRow[]>();
  const renameMut = useRenameConversationMutation();
  const deleteMut = useDeleteConversationMutation();

  const {
    activeId,
    subjectId,
    messages,
    redacted,
    question,
    streaming,
    opening,
    error,
    openCitation: open,
    setActiveId,
    setSubjectId,
    setMessages,
    setRedacted,
    setQuestion,
    setStreaming,
    setOpening,
    setError,
    setOpenCitation: setOpen,
    resetConversation,
  } = useCopilotStore();

  const [doomed, setDoomed] = useState<ConversationRow | null>(null);
  const [renaming, setRenaming] = useState<ConversationRow | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const suggestions = useCopilotSuggestionsQuery<Suggestion[]>(subjectId || undefined, activeId === null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages]);
  useEffect(
    () => () => {
      abort.current?.abort();
    },
    [],
  );

  const openConversation = useCallback(async (id: string | null) => {
    abort.current?.abort();
    setStreaming(false);
    if (id === null) {
      resetConversation();
      return;
    }
    setError(null);
    setOpen(null);
    setActiveId(id);
    setOpening(true);
    try {
      const r = await api.get<ConversationDetail>(`/copilot/conversations/${id}`);
      setMessages(r.data.messages);
      setRedacted(r.data.citationsRedacted);
      setSubjectId(r.data.subjectId ?? "");
    } catch (e) {
      setError(e instanceof ApiError ? e : null);
    } finally {
      setOpening(false);
    }
  }, [resetConversation, setActiveId, setError, setMessages, setOpen, setOpening, setRedacted, setStreaming, setSubjectId]);

  async function send(text: string) {
    const q = text.trim();
    if (q.length < 3 || streaming) return;
    setQuestion("");
    setError(null);
    setStreaming(true);
    const nowIso = new Date().toISOString();
    const userMsg: UiMessage = { id: `u-${crypto.randomUUID()}`, role: "user", content: q, citations: [], createdAt: nowIso };
    const pendingId = `a-${crypto.randomUUID()}`;
    setMessages((m) => [...m, userMsg, { id: pendingId, role: "assistant", content: "", citations: [], createdAt: nowIso, pending: true }]);
    const ctrl = new AbortController();
    abort.current = ctrl;
    let convId = activeId;
    try {
      await streamCopilot(
        { question: q, ...(activeId ? { conversationId: activeId } : {}), ...(subjectId ? { subjectId } : {}) },
        (ev) => {
          if (ev.type === "meta") {
            convId = ev.conversationId;
            setActiveId(ev.conversationId);
          } else if (ev.type === "token") setMessages((m) => m.map((x) => (x.id === pendingId ? { ...x, content: x.content + ev.text } : x)));
          else if (ev.type === "done") setMessages((m) => m.map((x) => (x.id === pendingId ? { ...ev.message, feedback: null } : x)));
          else if (ev.type === "error") setMessages((m) => m.map((x) => (x.id === pendingId ? { ...x, pending: false, failed: ev.message } : x)));
        },
        ctrl.signal,
      );
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Something went wrong.";
      setMessages((m) => m.filter((x) => x.id !== pendingId && x.id !== userMsg.id));
      setQuestion(q);
      setError(new ApiError(0, "ERROR", msg));
    } finally {
      setStreaming(false);
      setMessages((m) => m.map((x) => (x.id === pendingId && x.pending ? { ...x, pending: false, ...(x.content ? {} : { failed: "Stopped before an answer arrived." }) } : x)));
      if (convId) list.reload();
    }
  }

  function stop() {
    abort.current?.abort();
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(question);
    }
  };

  async function rate(m: UiMessage, rating: "up" | "down") {
    setMessages((all) => all.map((x) => (x.id === m.id ? { ...x, feedback: rating } : x)));
    await api.post(`/copilot/messages/${m.id}/feedback`, { rating }).catch(() => {
      setMessages((all) => all.map((x) => (x.id === m.id ? { ...x, feedback: m.feedback ?? null } : x)));
      toast.error("Couldn’t save your rating");
    });
  }

  async function remove() {
    if (!doomed) return;
    const r = await deleteMut.run(doomed.id);
    if (!r) toast.error("Couldn’t delete the conversation");
    if (activeId === doomed.id) void openConversation(null);
    setDoomed(null);
  }
  async function rename() {
    if (!renaming) return;
    const r = await renameMut.run({ id: renaming.id, title: newTitle.trim() });
    if (!r) toast.error("Couldn’t rename");
    setRenaming(null);
  }

  const citationPanel = open ? messages.find((m) => m.id === open.messageId)?.citations.find((c) => c.marker === open.marker) : undefined;

  return (
    <Require permission="copilot:use">
      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside aria-label="Conversations" className="space-y-3">
          <Button className="w-full" variant="secondary" onClick={() => void openConversation(null)}>
            <MessageSquarePlus size={16} aria-hidden /> New conversation
          </Button>
          <div className="lg:hidden">
            <Select label="Conversation" hideLabel value={activeId ?? ""} onChange={(e) => void openConversation(e.target.value || null)}>
              <option value="">Select a past conversation</option>
              {list.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
          <ul className="hidden max-h-[calc(100dvh-14rem)] flex-col gap-0.5 overflow-y-auto lg:flex">
            {list.loading ? <Skeleton className="h-10" /> : null}
            {list.data?.length === 0 ? <li className="px-2 py-3 text-[13px] text-ink-3">Your conversations will be listed here.</li> : null}
            {list.data?.map((c) => (
              <li key={c.id} className={cn("group flex items-center gap-1 rounded-md", activeId === c.id ? "bg-brand-soft" : "hover:bg-surface-2")}>
                <button type="button" onClick={() => void openConversation(c.id)} aria-current={activeId === c.id ? "true" : undefined} className="min-w-0 flex-1 px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-brand">
                  <span className={cn("block truncate text-sm", activeId === c.id ? "font-medium text-brand-text" : "text-ink")}>{c.title}</span>
                  <span className="block text-xs text-ink-3">{timeAgo(c.lastMessageAt)}</span>
                </button>
                <button type="button" aria-label={`Rename ${c.title}`} onClick={() => (setRenaming(c), setNewTitle(c.title))} className="rounded p-1.5 text-ink-3 opacity-0 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100">
                  <Pencil size={14} aria-hidden />
                </button>
                <button type="button" aria-label={`Delete ${c.title}`} onClick={() => setDoomed(c)} className="mr-1 rounded p-1.5 text-ink-3 opacity-0 hover:text-danger-text focus-visible:opacity-100 group-hover:opacity-100">
                  <Trash2 size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <Card className="flex min-h-[32rem] flex-col lg:h-[calc(100dvh-8.5rem)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
            <div>
              <h1 className="font-display text-lg font-semibold">Academic Copilot</h1>
              <p className="text-[13px] text-ink-2">Answers come only from your institution’s documents you’re allowed to read, with the source shown.</p>
            </div>
            <Select label="Subject" hideLabel value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!!activeId && messages.length > 0} containerClassName="w-56">
              <option value="">All my subjects</option>
              {subjects.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5" aria-live="polite" aria-busy={streaming}>
            {opening ? <Skeleton className="h-24" /> : null}
            {!opening && messages.length === 0 ? (
              <div className="mx-auto max-w-xl py-8">
                <h2 className="font-display text-xl font-semibold">What do you want to understand?</h2>
                <p className="mt-1 text-sm text-ink-2">Ask about a topic from your notes, syllabus or lab manual. If the material doesn’t cover it, the Copilot says so instead of guessing.</p>
                {suggestions.data && suggestions.data.length > 0 ? (
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {suggestions.data.map((s) => (
                      <li key={s.question}>
                        <button type="button" onClick={() => (setSubjectId(s.subjectId), void send(s.question))} className="rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-left text-[13px] hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand">
                          {s.question} <span className="text-ink-3">· {s.subjectName}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : suggestions.data ? (
                  <p className="mt-5 text-[13px] text-ink-3">No study documents are indexed for your subjects yet, so there are no suggestions.</p>
                ) : null}
              </div>
            ) : null}

            <ol className="space-y-6">
              {messages.map((m) => (
                <li key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                  {m.role === "user" ? (
                    <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-[15px] text-brand-ink">{m.content}</div>
                  ) : (
                    <div className="w-full max-w-[46rem]">
                      {m.pending && !m.content ? (
                        <p className="flex items-center gap-2 text-sm text-ink-2">
                          <Spinner size={14} /> Searching your documents…
                        </p>
                      ) : null}
                      {m.content ? <AnswerText text={m.content} onCite={(n) => setOpen({ messageId: m.id, marker: n })} /> : null}
                      {m.failed ? <Alert tone="danger" className="mt-2">{m.failed}</Alert> : null}
                      {m.grounding && GROUNDING_NOTE[m.grounding] ? (
                        <Badge tone={GROUNDING_NOTE[m.grounding]!.tone} className="mt-3">
                          {GROUNDING_NOTE[m.grounding]!.text}
                        </Badge>
                      ) : null}
                      {m.citations.length > 0 ? (
                        <details className="mt-3 rounded-md border border-line" open={open?.messageId === m.id}>
                          <summary className="cursor-pointer px-3 py-2 text-[13px] font-medium text-ink-2">
                            {m.citations.length} source{m.citations.length > 1 ? "s" : ""}
                          </summary>
                          <ul className="divide-y divide-line border-t border-line">
                            {m.citations.map((c) => (
                              <SourceItem key={c.chunkId} c={c} highlight={open?.messageId === m.id && open.marker === c.marker} />
                            ))}
                          </ul>
                        </details>
                      ) : null}
                      {!m.pending && !m.failed && m.id.length === 24 ? (
                        <div className="mt-2 flex items-center gap-1 text-ink-3">
                          <button type="button" aria-label="Helpful" aria-pressed={m.feedback === "up"} onClick={() => void rate(m, "up")} className={cn("rounded p-1.5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand", m.feedback === "up" && "text-ok-text")}>
                            <ThumbsUp size={15} aria-hidden />
                          </button>
                          <button type="button" aria-label="Not helpful" aria-pressed={m.feedback === "down"} onClick={() => void rate(m, "down")} className={cn("rounded p-1.5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand", m.feedback === "down" && "text-danger-text")}>
                            <ThumbsDown size={15} aria-hidden />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {redacted > 0 ? <Alert tone="warn" className="mt-4">{redacted} source{redacted > 1 ? "s" : ""} in this conversation can no longer be shown because access to that document changed.</Alert> : null}
            <div ref={bottom} />
          </div>

          <div className="border-t border-line p-4">
            {error ? <Alert tone="danger" className="mb-3">{error.message}</Alert> : null}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(question);
              }}
              className="flex items-end gap-2"
            >
              <div className="flex-1">
                <label htmlFor="copilot-q" className="sr-only">
                  Your question
                </label>
                <textarea
                  id="copilot-q"
                  rows={2}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={onKey}
                  maxLength={1500}
                  placeholder="Ask a question about your course material"
                  className="w-full resize-none rounded-md border border-line-strong bg-surface px-3 py-2 text-sm placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-brand"
                />
              </div>
              {streaming ? (
                <Button variant="secondary" onClick={stop} aria-label="Stop answering">
                  <Square size={14} aria-hidden /> Stop
                </Button>
              ) : (
                <Button type="submit" disabled={question.trim().length < 3}>
                  <SendHorizontal size={16} aria-hidden /> Ask
                </Button>
              )}
            </form>
            <p className="mt-2 text-xs text-ink-3">Enter to send, Shift+Enter for a new line. A small local model can still get things wrong: check the sources.</p>
          </div>
        </Card>
      </div>

      <ConfirmDialog open={!!doomed} danger title="Delete this conversation?" confirmLabel="Delete" onClose={() => setDoomed(null)} onConfirm={() => void remove()}>
        “{doomed?.title}” and its answers will be removed for good.
      </ConfirmDialog>
      {renaming ? (
        <ConfirmDialog open title="Rename conversation" confirmLabel="Save name" onClose={() => setRenaming(null)} onConfirm={() => void rename()}>
          <Input label="Title" value={newTitle} maxLength={120} onChange={(e) => setNewTitle(e.target.value)} />
        </ConfirmDialog>
      ) : null}
      {citationPanel ? <span className="sr-only" aria-live="polite">Showing source {citationPanel.marker}: {citationPanel.documentTitle}</span> : null}
    </Require>
  );
}

function SourceItem({ c, highlight }: { c: CitationView; highlight: boolean }) {
  return (
    <li className={cn("px-3 py-2.5 text-[13px]", highlight && "bg-brand-soft")}>
      <p className="font-medium text-ink">
        <span className="mr-1.5 inline-grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded bg-brand-soft px-1 text-[11px] font-semibold text-brand-text">{c.marker}</span>
        {c.documentTitle}
        <span className="font-normal text-ink-3">
          {c.page ? ` · page ${c.page}` : ""}
          {c.section ? ` · ${c.section}` : ""}
        </span>
      </p>
      <blockquote className="mt-1 border-l-2 border-line-strong pl-3 text-ink-2">{c.excerpt}</blockquote>
    </li>
  );
}
