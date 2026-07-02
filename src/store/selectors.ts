// src/store/selectors.ts
import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "./store";
import { tasksAdapterSelectors } from "./tasksSlice";

export const selectAllTasks = tasksAdapterSelectors.selectAll;
export const selectTaskById = tasksAdapterSelectors.selectById;

export const selectUi = (state: RootState) => state.ui;

export const selectVisibleTasks = createSelector(
  [selectAllTasks, selectUi],
  (tasks, ui) => {
    const search = ui.search.trim().toLowerCase();

    const filtered = tasks.filter((task) => {
      if (ui.typeFilter !== "all" && task.type !== ui.typeFilter) return false;
      if (ui.statusFilter !== "all" && task.status !== ui.statusFilter) return false;
      if (search && !task.title.toLowerCase().includes(search)) return false;
      return true;
    });

    const direction = ui.sortDirection === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = a[ui.sortField];
      const bv = b[ui.sortField];
      return (av - bv) * direction;
    });
  }
);

export const selectTaskCounts = createSelector([selectAllTasks], (tasks) => {
  const byStatus: Record<string, number> = {};
  for (const task of tasks) {
    byStatus[task.status] = (byStatus[task.status] ?? 0) + 1;
  }
  return { total: tasks.length, byStatus };
});

export const selectSelectedTask = createSelector(
  [(state: RootState) => state, selectUi],
  (state, ui) => (ui.selectedTaskId ? selectTaskById(state, ui.selectedTaskId) : undefined)
);

export const selectTasksMeta = (state: RootState) => ({
  status: state.tasks.status,
  error: state.tasks.error,
  page: state.tasks.page,
  pageSize: state.tasks.pageSize,
  total: state.tasks.total,
  origin: state.tasks.origin,
  cachedAt: state.tasks.cachedAt,
  connectionStatus: state.tasks.connectionStatus,
});
