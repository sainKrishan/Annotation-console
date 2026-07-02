// src/components/TaskFilters.tsx
"use client";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectUi } from "@/store/selectors";
import { setSearch, setSort, setStatusFilter, setTypeFilter, type SortField } from "@/store/uiSlice";
import type { TaskStatus } from "@/types/task";

const TYPE_OPTIONS = ["all", "image", "audio", "text", "unknown"] as const;
const STATUS_OPTIONS: Array<TaskStatus | "all"> = ["all", "todo", "in_progress", "qa", "blocked", "done", "unknown"];

export function TaskFilters() {
  const dispatch = useAppDispatch();
  const ui = useAppSelector(selectUi);

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 bg-white p-3">
      <input
        type="text"
        placeholder="Search title…"
        aria-label="Search tasks"
        value={ui.search}
        onChange={(e) => dispatch(setSearch(e.target.value))}
        className="rounded border border-gray-300 px-3 py-1.5 text-sm"
      />

      <label className="flex items-center gap-1 text-sm">
        Type
        <select
          aria-label="Filter by type"
          value={ui.typeFilter}
          onChange={(e) => dispatch(setTypeFilter(e.target.value))}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          {TYPE_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-1 text-sm">
        Status
        <select
          aria-label="Filter by status"
          value={ui.statusFilter}
          onChange={(e) => dispatch(setStatusFilter(e.target.value as TaskStatus | "all"))}
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-1 text-sm">
        Sort by
        <select
          aria-label="Sort field"
          value={ui.sortField}
          onChange={(e) =>
            dispatch(setSort({ field: e.target.value as SortField, direction: ui.sortDirection }))
          }
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
        >
          <option value="updatedAt">Updated</option>
          <option value="annotationCount">Annotation count</option>
        </select>
        <button
          type="button"
          onClick={() =>
            dispatch(setSort({ field: ui.sortField, direction: ui.sortDirection === "asc" ? "desc" : "asc" }))
          }
          className="rounded border border-gray-300 px-2 py-1.5 text-sm"
          aria-label="Toggle sort direction"
        >
          {ui.sortDirection === "asc" ? "↑" : "↓"}
        </button>
      </label>
    </div>
  );
}
