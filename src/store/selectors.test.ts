// src/store/selectors.test.ts
import { selectVisibleTasks } from "./selectors";
import type { RootState } from "./store";
import type { Task } from "@/types/task";

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: "t1",
    title: "Task 1",
    type: "image",
    status: "todo",
    assignee: null,
    annotationCount: 0,
    updatedAt: 1000,
    meta: {},
    warnings: [],
    ...overrides,
  } as Task;
}

function makeState(tasks: Task[], uiOverrides: Partial<RootState["ui"]> = {}): RootState {
  return {
    tasks: {
      ids: tasks.map((t) => t.id),
      entities: Object.fromEntries(tasks.map((t) => [t.id, t])),
      status: "succeeded",
      error: null,
      page: 1,
      pageSize: 20,
      total: tasks.length,
      origin: "network",
      cachedAt: null,
      connectionStatus: "open",
      pendingEventsByTaskId: {},
    },
    ui: {
      search: "",
      typeFilter: "all",
      statusFilter: "all",
      sortField: "updatedAt",
      sortDirection: "desc",
      selectedTaskId: null,
      ...uiOverrides,
    },
  } as unknown as RootState;
}

describe("selectVisibleTasks", () => {
  const tasks = [
    makeTask({ id: "1", title: "Cat photo", type: "image", status: "todo", updatedAt: 100 }),
    makeTask({ id: "2", title: "Dog audio", type: "audio", status: "done", updatedAt: 300 }),
    makeTask({ id: "3", title: "Transcript review", type: "text", status: "in_progress", updatedAt: 200 }),
  ];

  it("returns all tasks sorted by updatedAt desc by default", () => {
    const state = makeState(tasks);
    const result = selectVisibleTasks(state);
    expect(result.map((t) => t.id)).toEqual(["2", "3", "1"]);
  });

  it("filters by type", () => {
    const state = makeState(tasks, { typeFilter: "audio" });
    const result = selectVisibleTasks(state);
    expect(result.map((t) => t.id)).toEqual(["2"]);
  });

  it("filters by status", () => {
    const state = makeState(tasks, { statusFilter: "in_progress" });
    const result = selectVisibleTasks(state);
    expect(result.map((t) => t.id)).toEqual(["3"]);
  });

  it("filters by case-insensitive search on title", () => {
    const state = makeState(tasks, { search: "cat" });
    const result = selectVisibleTasks(state);
    expect(result.map((t) => t.id)).toEqual(["1"]);
  });

  it("combines filters", () => {
    const state = makeState(tasks, { typeFilter: "image", statusFilter: "todo", search: "cat" });
    const result = selectVisibleTasks(state);
    expect(result.map((t) => t.id)).toEqual(["1"]);
  });
});
