// src/components/__tests__/TaskFilters.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import tasksReducer from "@/store/tasksSlice";
import uiReducer from "@/store/uiSlice";
import { TaskFilters } from "@/components/TaskFilters";
import { TaskTable } from "@/components/TaskTable";
import type { Task } from "@/types/task";
import type { RootState } from "@/store/store";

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

function renderWithStore() {
  const preloadedState: RootState = {
    tasks: {
      ids: ["1", "2"],
      entities: {
        "1": makeTask({ id: "1", title: "Cat photo review", type: "image", updatedAt: 200 }),
        "2": makeTask({ id: "2", title: "Podcast transcript", type: "audio", updatedAt: 100 }),
      },
      status: "succeeded",
      error: null,
      page: 1,
      pageSize: 20,
      total: 2,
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
    },
  };

  const store = configureStore({
    reducer: { tasks: tasksReducer, ui: uiReducer },
    preloadedState,
  });

  render(
    <Provider store={store}>
      <TaskFilters />
      <TaskTable />
    </Provider>
  );

  return store;
}

describe("TaskFilters + TaskTable integration", () => {
  it("filters the visible rows when searching by title", async () => {
    renderWithStore();
    const user = userEvent.setup();

    expect(screen.getByText("Cat photo review")).toBeInTheDocument();
    expect(screen.getByText("Podcast transcript")).toBeInTheDocument();

    const search = screen.getByLabelText("Search tasks");
    await user.type(search, "podcast");

    expect(screen.queryByText("Cat photo review")).not.toBeInTheDocument();
    expect(screen.getByText("Podcast transcript")).toBeInTheDocument();
  });

  it("filters the visible rows by type", async () => {
    renderWithStore();
    const user = userEvent.setup();

    const typeSelect = screen.getByLabelText("Filter by type");
    await user.selectOptions(typeSelect, "image");

    expect(screen.getByText("Cat photo review")).toBeInTheDocument();
    expect(screen.queryByText("Podcast transcript")).not.toBeInTheDocument();
  });
});
