export type Formula = {
  id: string; examId: string; kind: "formula" | "trick"; collection?: string; subjectName: string; chapterName: string; topicName: string;
  title: string; body: string; shortcut: string; example: string; bookmarked: boolean; createdAt: number;
};

import type { Msg } from "./ai.ts";
export type Conversation = { id: string; examId: string; title: string; createdAt: number; updatedAt: number; messages: Msg[] };

export type Lesson = { id: string; examId: string; topicId: string; topicName: string; level: string; markdown: string; sources: string[]; createdAt: number };
