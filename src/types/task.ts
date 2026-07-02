// src/types/task.ts

export type TaskStatus = "todo" | "in_progress" | "qa" | "blocked" | "done" | "unknown";

export interface Assignee {
  id: string;
  name: string;
}

interface TaskBase {
  id: string;
  title: string;
  status: TaskStatus;
  assignee: Assignee | null;
  annotationCount: number;
  updatedAt: number; // always normalized to epoch ms
  meta: Record<string, unknown>;
  /**
   * Set when a field arrived in a shape we couldn't fully trust and we had
   * to fall back to a safe default (see normalize.ts). Surfaced in the UI
   * so bad data is visible rather than silently hidden.
   */
  warnings: string[];
}

export type Task =
  | (TaskBase & { type: "image" })
  | (TaskBase & { type: "audio" })
  | (TaskBase & { type: "text" })
  | (TaskBase & { type: "unknown"; originalType: string });

export interface TasksPageResponse {
  page: number;
  pageSize: number;
  total: number;
  items: unknown[];
}

// ---- WebSocket event shapes ----

export interface TaskUpdatedEvent {
  kind: "task.updated";
  payload: { id: string; status: string; updatedAt: number };
}

export interface TaskAssignedEvent {
  kind: "task.assigned";
  payload: { id: string; assignee: Assignee | null };
}

export interface AnnotationCreatedEvent {
  kind: "annotation.created";
  payload: { taskId: string; by: string; at: number };
}

export type TaskFeedEvent = TaskUpdatedEvent | TaskAssignedEvent | AnnotationCreatedEvent;
