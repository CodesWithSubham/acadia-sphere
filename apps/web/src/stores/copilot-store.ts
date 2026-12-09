"use client";

import { create } from "zustand";
import type { ApiError } from "@/lib/api";
import type { CopilotMessageView } from "@/lib/stream";

export interface CopilotUiMessage extends CopilotMessageView {
  pending?: boolean;
  failed?: string;
}

interface CopilotState {
  activeId: string | null;
  subjectId: string;
  messages: CopilotUiMessage[];
  redacted: number;
  question: string;
  streaming: boolean;
  opening: boolean;
  error: ApiError | null;
  openCitation: { messageId: string; marker: number } | null;

  setActiveId: (id: string | null) => void;
  setSubjectId: (subjectId: string) => void;
  setMessages: (updater: CopilotUiMessage[] | ((prev: CopilotUiMessage[]) => CopilotUiMessage[])) => void;
  setRedacted: (count: number) => void;
  setQuestion: (question: string) => void;
  setStreaming: (streaming: boolean) => void;
  setOpening: (opening: boolean) => void;
  setError: (error: ApiError | null) => void;
  setOpenCitation: (citation: { messageId: string; marker: number } | null) => void;
  resetConversation: () => void;
}

/** Client-side Academic Copilot chat & streaming state. */
export const useCopilotStore = create<CopilotState>((set) => ({
  activeId: null,
  subjectId: "",
  messages: [],
  redacted: 0,
  question: "",
  streaming: false,
  opening: false,
  error: null,
  openCitation: null,

  setActiveId: (activeId) => set({ activeId }),
  setSubjectId: (subjectId) => set({ subjectId }),
  setMessages: (updater) =>
    set((s) => ({
      messages: typeof updater === "function" ? updater(s.messages) : updater,
    })),
  setRedacted: (redacted) => set({ redacted }),
  setQuestion: (question) => set({ question }),
  setStreaming: (streaming) => set({ streaming }),
  setOpening: (opening) => set({ opening }),
  setError: (error) => set({ error }),
  setOpenCitation: (openCitation) => set({ openCitation }),
  resetConversation: () =>
    set({
      activeId: null,
      messages: [],
      redacted: 0,
      error: null,
      openCitation: null,
    }),
}));
