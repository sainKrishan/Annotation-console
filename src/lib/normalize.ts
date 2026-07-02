// src/lib/normalize.ts
//
// The mock server returns intentionally messy payloads:
//  - `type` is usually image/audio/text but can be anything else ("video")
//  - `status` arrives with inconsistent casing/spelling
//  - `updatedAt` is sometimes an epoch-ms number, sometimes an ISO string
//  - `annotationCount` is sometimes a string
//  - `assignee` is sometimes null
//
// Philosophy: never throw, never silently drop a task. If a field can't be
// trusted, fall back to a safe default and record a warning on the task so
// the problem is visible (in the UI and in tests) instead of hidden.

import type { Assignee, Task, TaskStatus } from "@/types/task";

const KNOWN_TYPES = new Set(["image", "audio", "text"]);

const STATUS_MAP: Record<string, TaskStatus> = {
  todo: "todo",
  in_progress: "in_progress",
  inprogress: "in_progress",
  qa: "qa",
  blocked: "blocked",
  done: "done",
};

function normalizeStatus(raw: unknown, warnings: string[]): TaskStatus {
  if (typeof raw !== "string") {
    warnings.push(`status was not a string (${JSON.stringify(raw)}), defaulted to "unknown"`);
    return "unknown";
  }
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const mapped = STATUS_MAP[key];
  if (!mapped) {
    warnings.push(`unrecognized status "${raw}", defaulted to "unknown"`);
    return "unknown";
  }
  return mapped;
}

function normalizeUpdatedAt(raw: unknown, warnings: string[]): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  warnings.push(`updatedAt could not be parsed (${JSON.stringify(raw)}), defaulted to now`);
  return Date.now();
}

function normalizeAnnotationCount(raw: unknown, warnings: string[]): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isNaN(parsed)) return parsed;
  }
  warnings.push(`annotationCount could not be parsed (${JSON.stringify(raw)}), defaulted to 0`);
  return 0;
}

function normalizeAssignee(raw: unknown, warnings: string[]): Assignee | null {
  if (raw === null || raw === undefined) return null;
  if (
    typeof raw === "object" &&
    raw !== null &&
    "id" in raw &&
    "name" in raw &&
    typeof (raw as Record<string, unknown>).id === "string" &&
    typeof (raw as Record<string, unknown>).name === "string"
  ) {
    return { id: (raw as Assignee).id, name: (raw as Assignee).name };
  }
  warnings.push(`assignee had an unexpected shape (${JSON.stringify(raw)}), treated as unassigned`);
  return null;
}

function normalizeMeta(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

/**
 * Turns one raw task payload from the mock API into our clean internal
 * `Task` model. Never throws: malformed input degrades into fields tagged
 * with a warning rather than crashing the page or dropping the row.
 */
export function normalizeTask(raw: unknown): Task {
  const warnings: string[] = [];

  if (typeof raw !== "object" || raw === null) {
    // Completely unusable payload — still return a placeholder row rather
    // than dropping it, so the count of tasks in the UI matches the server.
    return {
      id: `invalid-${Math.random().toString(36).slice(2)}`,
      title: "(invalid task payload)",
      type: "unknown",
      originalType: typeof raw,
      status: "unknown",
      assignee: null,
      annotationCount: 0,
      updatedAt: Date.now(),
      meta: {},
      warnings: ["entire payload was not an object"],
    };
  }

  const r = raw as Record<string, unknown>;

  const id = typeof r.id === "string" ? r.id : String(r.id ?? `unknown-${Math.random().toString(36).slice(2)}`);
  if (typeof r.id !== "string") warnings.push(`id was not a string, coerced to "${id}"`);

  const title = typeof r.title === "string" && r.title.length > 0 ? r.title : `Untitled task ${id}`;
  if (title !== r.title) warnings.push("title missing or empty, used a fallback");

  const rawType = r.type;
  const status = normalizeStatus(r.status, warnings);
  const assignee = normalizeAssignee(r.assignee, warnings);
  const annotationCount = normalizeAnnotationCount(r.annotationCount, warnings);
  const updatedAt = normalizeUpdatedAt(r.updatedAt, warnings);
  const meta = normalizeMeta(r.meta);

  const base = { id, title, status, assignee, annotationCount, updatedAt, meta, warnings };

  if (typeof rawType === "string" && KNOWN_TYPES.has(rawType)) {
    return { ...base, type: rawType as "image" | "audio" | "text" };
  }

  warnings.push(`unrecognized task type "${String(rawType)}"`);
  return { ...base, type: "unknown", originalType: String(rawType) };
}

export function normalizeTasks(raw: unknown[]): Task[] {
  return raw.map(normalizeTask);
}
