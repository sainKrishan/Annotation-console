// src/store/tasksSlice.ts
import { createAsyncThunk, createEntityAdapter, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "./store";
import type { Task, TaskFeedEvent, TasksPageResponse } from "@/types/task";
import { normalizeTasks } from "@/lib/normalize";
import { readTasksCache, writeTasksCache } from "@/lib/indexeddb";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000";

const tasksAdapter = createEntityAdapter<Task>();

export type FetchStatus = "idle" | "loading" | "succeeded" | "failed";
export type DataOrigin = "none" | "cache" | "network";

interface TasksState {
  status: FetchStatus;
  error: string | null;
  page: number;
  pageSize: number;
  total: number;
  origin: DataOrigin;
  cachedAt: number | null;
  connectionStatus: "connecting" | "open" | "reconnecting" | "closed";
  /**
   * Events referencing a task id we haven't loaded yet. Applied as soon as
   * that task is added to the store (see the extraReducers for
   * fetchTasksPage.fulfilled and hydrateFromCache).
   */
  pendingEventsByTaskId: Record<string, TaskFeedEvent[]>;
}

const initialState = tasksAdapter.getInitialState<TasksState>({
  status: "idle",
  error: null,
  page: 0,
  pageSize: 20,
  total: 0,
  origin: "none",
  cachedAt: null,
  connectionStatus: "closed",
  pendingEventsByTaskId: {},
});

export const hydrateFromCache = createAsyncThunk("tasks/hydrateFromCache", async () => {
  const cached = await readTasksCache();
  return cached; // null if nothing cached
});

export const fetchTasksPage = createAsyncThunk<
  { response: TasksPageResponse; tasks: Task[] },
  { page: number; pageSize?: number },
  { state: RootState }
>("tasks/fetchTasksPage", async ({ page, pageSize }, { getState }) => {
  const size = pageSize ?? getState().tasks.pageSize;
  const res = await fetch(`${API_BASE}/api/tasks?page=${page}&pageSize=${size}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch tasks page ${page}: ${res.status} ${res.statusText}`);
  }
  const response: TasksPageResponse = await res.json();
  const tasks = normalizeTasks(response.items);
  return { response, tasks };
});

function applyPendingEvents(state: typeof initialState, task: Task): Task {
  const pending = state.pendingEventsByTaskId[task.id];
  if (!pending || pending.length === 0) return task;

  let next = task;
  for (const event of pending) {
    next = applyEventToTask(next, event);
  }
  delete state.pendingEventsByTaskId[task.id];
  return next;
}

function applyEventToTask(task: Task, event: TaskFeedEvent): Task {
  switch (event.kind) {
    case "task.updated":
      return {
        ...task,
        status: normalizeIncomingStatus(event.payload.status),
        updatedAt: event.payload.updatedAt,
      };
    case "task.assigned":
      return { ...task, assignee: event.payload.assignee };
    case "annotation.created":
      return { ...task, annotationCount: task.annotationCount + 1, updatedAt: event.payload.at };
    default:
      return task;
  }
}

// Live WS events use the same loose status strings as the REST payload, so
// route them through the same normalization the REST layer uses.
function normalizeIncomingStatus(raw: string): Task["status"] {
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const map: Record<string, Task["status"]> = {
    todo: "todo",
    in_progress: "in_progress",
    inprogress: "in_progress",
    qa: "qa",
    blocked: "blocked",
    done: "done",
  };
  return map[key] ?? "unknown";
}

const tasksSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    setPageSize(state, action: PayloadAction<number>) {
      state.pageSize = action.payload;
    },
    setConnectionStatus(state, action: PayloadAction<TasksState["connectionStatus"]>) {
      state.connectionStatus = action.payload;
    },
    /**
     * Applies a single live event from useTaskFeed. If the referenced task
     * hasn't been loaded yet, the event is queued and replayed the moment
     * the task does get loaded, instead of being dropped on the floor.
     */
    applyFeedEvent(state, action: PayloadAction<TaskFeedEvent>) {
      const event = action.payload;
      const taskId = event.kind === "annotation.created" ? event.payload.taskId : event.payload.id;
      const existing = state.entities[taskId];

      if (!existing) {
        const queue = state.pendingEventsByTaskId[taskId] ?? [];
        queue.push(event);
        state.pendingEventsByTaskId[taskId] = queue;
        return;
      }

      const updated = applyEventToTask(existing, event);
      tasksAdapter.setOne(state, updated);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateFromCache.fulfilled, (state, action) => {
        if (!action.payload) return;
        // Don't clobber data that's already loaded from the network.
        if (state.status === "succeeded") return;
        tasksAdapter.setAll(state, action.payload.tasks);
        state.origin = "cache";
        state.cachedAt = action.payload.cachedAt;
      })
      .addCase(fetchTasksPage.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchTasksPage.fulfilled, (state, action) => {
        const { response, tasks } = action.payload;
        const resolved = tasks.map((t) => applyPendingEvents(state, t));
        tasksAdapter.upsertMany(state, resolved);
        state.status = "succeeded";
        state.page = response.page;
        state.pageSize = response.pageSize;
        state.total = response.total;
        state.origin = "network";
      })
      .addCase(fetchTasksPage.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Failed to fetch tasks";
      });
  },
});

export const { setPageSize, setConnectionStatus, applyFeedEvent } = tasksSlice.actions;
export default tasksSlice.reducer;

export const tasksAdapterSelectors = tasksAdapter.getSelectors<RootState>((state) => state.tasks);

/**
 * Fires after a page of tasks lands, so newly-cached data is persisted for
 * next reload's instant paint. Called from the component/thunk layer to
 * keep this module free of store-instance side effects.
 */
export function persistTasksSnapshot(tasks: Task[]) {
  // Fire and forget — writeTasksCache never throws.
  void writeTasksCache(tasks);
}
