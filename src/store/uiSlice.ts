// src/store/uiSlice.ts
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TaskStatus } from "@/types/task";

export type SortField = "updatedAt" | "annotationCount";
export type SortDirection = "asc" | "desc";

interface UiState {
  search: string;
  typeFilter: string | "all";
  statusFilter: TaskStatus | "all";
  sortField: SortField;
  sortDirection: SortDirection;
  selectedTaskId: string | null;
}

const initialState: UiState = {
  search: "",
  typeFilter: "all",
  statusFilter: "all",
  sortField: "updatedAt",
  sortDirection: "desc",
  selectedTaskId: null,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setSearch(state, action: PayloadAction<string>) {
      state.search = action.payload;
    },
    setTypeFilter(state, action: PayloadAction<string | "all">) {
      state.typeFilter = action.payload;
    },
    setStatusFilter(state, action: PayloadAction<TaskStatus | "all">) {
      state.statusFilter = action.payload;
    },
    setSort(state, action: PayloadAction<{ field: SortField; direction: SortDirection }>) {
      state.sortField = action.payload.field;
      state.sortDirection = action.payload.direction;
    },
    selectTask(state, action: PayloadAction<string | null>) {
      state.selectedTaskId = action.payload;
    },
  },
});

export const { setSearch, setTypeFilter, setStatusFilter, setSort, selectTask } = uiSlice.actions;
export default uiSlice.reducer;
