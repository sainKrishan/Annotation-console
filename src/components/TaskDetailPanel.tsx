// src/components/TaskDetailPanel.tsx
"use client";

import { useAppSelector } from "@/store/hooks";
import { selectSelectedTask } from "@/store/selectors";
import { TaskSummary } from "./TaskSummary";

export function TaskDetailPanel() {
  const task = useAppSelector(selectSelectedTask);

  if (!task) {
    return <div className="p-4 text-sm text-gray-500">Select a task to see details and its AI summary.</div>;
  }

  return (
    <div className="space-y-4 p-4">
      <div>
        <h2 className="text-lg font-semibold">{task.title}</h2>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-gray-600">
          <dt>Type</dt>
          <dd>{task.type === "unknown" ? `unknown (${task.originalType})` : task.type}</dd>
          <dt>Status</dt>
          <dd>{task.status}</dd>
          <dt>Assignee</dt>
          <dd>{task.assignee?.name ?? "Unassigned"}</dd>
          <dt>Annotations</dt>
          <dd>{task.annotationCount}</dd>
          <dt>Updated</dt>
          <dd>{new Date(task.updatedAt).toLocaleString()}</dd>
        </dl>
        {task.warnings.length > 0 && (
          <div className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800">
            <strong>Data warnings:</strong> {task.warnings.join("; ")}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-700">AI summary</h3>
        <TaskSummary taskId={task.id} />
      </div>
    </div>
  );
}
