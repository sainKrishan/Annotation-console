// src/app/page.tsx
"use client";

import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchTasksPage, hydrateFromCache, persistTasksSnapshot } from "@/store/tasksSlice";
import { selectAllTasks, selectTaskCounts, selectTasksMeta } from "@/store/selectors";
import { useTaskFeed } from "@/hooks/useTaskFeed";
import { TaskFilters } from "@/components/TaskFilters";
import { TaskTable } from "@/components/TaskTable";
import { TaskDetailPanel } from "@/components/TaskDetailPanel";

const PAGE_SIZE = 20;

export default function Page() {
  const dispatch = useAppDispatch();
  const meta = useAppSelector(selectTasksMeta);
  const counts = useAppSelector(selectTaskCounts);
  const allTasks = useAppSelector(selectAllTasks);

  useTaskFeed();

  // On mount: paint from IndexedDB cache immediately (if present), then
  // kick off a network fetch of page 1 to revalidate.
  useEffect(() => {
    dispatch(hydrateFromCache());
    dispatch(fetchTasksPage({ page: 1, pageSize: PAGE_SIZE }));
  }, [dispatch]);

  // Persist a fresh snapshot to IndexedDB whenever a network fetch succeeds,
  // so the next reload has an up-to-date cache to paint from.
  useEffect(() => {
    if (meta.status === "succeeded" && meta.origin === "network") {
      persistTasksSnapshot(allTasks);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.status, meta.origin]);

  const hasMore = meta.total > 0 && meta.page * meta.pageSize < meta.total;

  return (
    <main className="flex h-screen flex-col">
      <header className="border-b border-gray-200 bg-white px-4 py-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Annotation Activity Console</h1>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span>
              Live feed:{" "}
              <span
                className={
                  meta.connectionStatus === "open"
                    ? "text-green-600"
                    : meta.connectionStatus === "reconnecting" || meta.connectionStatus === "connecting"
                      ? "text-amber-600"
                      : "text-gray-400"
                }
              >
                {meta.connectionStatus}
              </span>
            </span>
            <span>
              Loaded {counts.total} of {meta.total || "?"} tasks
            </span>
            {meta.origin === "cache" && (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">
                showing cached data{meta.cachedAt ? ` from ${new Date(meta.cachedAt).toLocaleTimeString()}` : ""}
              </span>
            )}
          </div>
        </div>
      </header>

      <TaskFilters />

      {meta.status === "failed" && (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          Failed to load tasks: {meta.error}
          <button
            className="ml-3 underline"
            onClick={() => dispatch(fetchTasksPage({ page: 1, pageSize: PAGE_SIZE }))}
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <section className="flex min-h-0 flex-1 flex-col overflow-auto border-r border-gray-200">
          {meta.status === "loading" && counts.total === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading tasks…</div>
          ) : (
            <>
              <TaskTable />
              <div className="flex items-center justify-center gap-3 border-t border-gray-100 p-3">
                {hasMore ? (
                  <button
                    onClick={() => dispatch(fetchTasksPage({ page: meta.page + 1, pageSize: PAGE_SIZE }))}
                    disabled={meta.status === "loading"}
                    className="rounded bg-gray-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                  >
                    {meta.status === "loading" ? "Loading…" : "Load more"}
                  </button>
                ) : (
                  <span className="text-xs text-gray-400">All tasks loaded</span>
                )}
              </div>
            </>
          )}
        </section>

        <aside className="w-[420px] overflow-auto bg-gray-50">
          <TaskDetailPanel />
        </aside>
      </div>
    </main>
  );
}
