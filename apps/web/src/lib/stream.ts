import { API_BASE_URL, ApiError } from "./api";

export interface CitationView {
  marker: number;
  documentId: string;
  chunkId: string;
  documentTitle: string;
  page?: number;
  section?: string;
  excerpt: string;
  score: number;
}
export interface CopilotMessageView {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: CitationView[];
  grounding?: "grounded" | "no_context" | "unverified" | "blocked" | "error";
  createdAt: string;
  feedback?: "up" | "down" | null;
}
export type CopilotEvent =
  | { type: "meta"; conversationId: string; userMessageId: string }
  | { type: "token"; text: string }
  | { type: "done"; conversationId: string; message: CopilotMessageView; cached: boolean }
  | { type: "error"; code: string; message: string };

/** Posts a question and reads the server-sent events as they arrive. Resolves when the stream ends. */
export async function streamCopilot(body: { question: string; conversationId?: string; subjectId?: string }, onEvent: (e: CopilotEvent) => void, signal: AbortSignal): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/copilot/ask`, { method: "POST", credentials: "include", signal, headers: { "content-type": "application/json", accept: "text/event-stream" }, body: JSON.stringify({ ...body, stream: true }) });
  } catch (err) {
    if ((err as Error).name === "AbortError") return;
    throw new ApiError(0, "NETWORK", "Can’t reach the server. Check your connection and try again.");
  }
  if (!res.ok || !res.body) {
    let message = res.status === 429 ? "You’re asking too quickly. Wait a moment and try again." : "The Copilot couldn’t take that question.";
    let code = "ERROR";
    let details: unknown;
    try {
      const j = await res.json();
      message = j?.error?.message ?? message;
      code = j?.error?.code ?? code;
      details = j?.error?.details;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, code, message, details);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep: number;
      while ((sep = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const data = block
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trimStart())
          .join("\n");
        if (!data) continue;
        try {
          onEvent(JSON.parse(data) as CopilotEvent);
        } catch {
          /* ignore a malformed event rather than dropping the whole answer */
        }
      }
    }
  } catch (err) {
    if ((err as Error).name !== "AbortError") throw err;
  }
}
