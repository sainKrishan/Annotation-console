// src/components/TaskTicker.tsx
// Fixed version of buggy/TaskTicker.tsx — see DECISIONS.md for a bug-by-bug writeup.
"use client";

import { useEffect, useState } from "react";

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // (A) keep a running clock for "x seconds ago".
  // Fix: use the functional updater so this doesn't depend on a `tick`
  // value captured in the effect's closure.
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // (B) refetch whenever selection changes.
  // Fixes:
  //  - guard against selectedId === null (was fetching /api/tasks/null on mount)
  //  - ignore out-of-order responses if the user re-selects quickly (race condition)
  //  - upsert by id instead of blindly pushing, and never mutate state directly
  useEffect(() => {
    if (!selectedId) return;
    let ignore = false;

    fetch(`${apiBase}/api/tasks/${selectedId}`)
      .then((r) => r.json())
      .then((t: Task) => {
        if (ignore) return; // a newer selection has already superseded this response
        setTasks((prev) => {
          const withoutT = prev.filter((p) => p.id !== t.id);
          return [...withoutT, t];
        });
      })
      .catch(() => {
        // intentionally swallow network errors here; a production version
        // would surface this via an error state
      });

    return () => {
      ignore = true;
    };
  }, [selectedId, apiBase]);

  // (C) newest first.
  // Fix: Array.prototype.sort mutates in place. Sorting `tasks` directly here
  // mutated component state outside of setState, which is unsafe and can
  // produce stale/inconsistent renders. Sort a copy instead.
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);

  // `tick` intentionally referenced so this component re-renders every
  // second and the "x seconds ago" label recomputes.
  void tick;

  return (
    <ul>
      {sorted.map((t) => (
        // (D) Fix: key by stable task id, not array index. Index keys break
        // when the list is re-sorted (as it is here, every render).
        <li key={t.id} onClick={() => setSelectedId(t.id)}>
          {t.title} (updated {Math.floor((Date.now() - t.updatedAt) / 1000)}s ago)
        </li>
      ))}
    </ul>
  );
}
