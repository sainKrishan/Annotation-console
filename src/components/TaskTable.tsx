// src/components/TaskTable.tsx
"use client";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectUi, selectVisibleTasks } from "@/store/selectors";
import { selectTask } from "@/store/uiSlice";
import type { Task } from "@/types/task";

function statusBadgeClasses(status: Task["status"]) {
  switch (status) {
    case "done":
      return "bg-green-100 text-green-800";
    case "in_progress":
      return "bg-blue-100 text-blue-800";
    case "qa":
      return "bg-purple-100 text-purple-800";
    case "blocked":
      return "bg-red-100 text-red-800";
    case "todo":
      return "bg-gray-100 text-gray-700";
    default:
      return "bg-yellow-100 text-yellow-800";
  }
}

export function TaskTable() {
  const dispatch = useAppDispatch();
  const tasks = useAppSelector(selectVisibleTasks);
  const ui = useAppSelector(selectUi);

  if (tasks.length === 0) {
    return <div className="p-8 text-center text-sm text-gray-500">No tasks match the current filters.</div>;
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-gray-200 bg-gray-100 text-left text-xs uppercase text-gray-500">
          <th className="px-3 py-2">Title</th>
          <th className="px-3 py-2">Type</th>
          <th className="px-3 py-2">Status</th>
          <th className="px-3 py-2">Assignee</th>
          <th className="px-3 py-2">Annotations</th>
          <th className="px-3 py-2">Updated</th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr
            key={task.id}
            onClick={() => dispatch(selectTask(task.id))}
            className={`cursor-pointer border-b border-gray-100 hover:bg-gray-50 ${
              ui.selectedTaskId === task.id ? "bg-blue-50" : ""
            }`}
          >
            <td className="px-3 py-2">
              {task.title}
              {task.warnings.length > 0 && (
                <span className="ml-2 text-xs text-amber-600" title={task.warnings.join("; ")}>
                  ⚠︎
                </span>
              )}
            </td>
            <td className="px-3 py-2">{task.type === "unknown" ? `unknown (${task.originalType})` : task.type}</td>
            <td className="px-3 py-2">
              <span className={`rounded px-2 py-0.5 text-xs ${statusBadgeClasses(task.status)}`}>
                {task.status}
              </span>
            </td>
            <td className="px-3 py-2">{task.assignee?.name ?? "—"}</td>
            <td className="px-3 py-2">{task.annotationCount}</td>
            <td className="px-3 py-2">{new Date(task.updatedAt).toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
