// src/lib/indexeddb.ts
//
// Caches the most recently loaded task list in IndexedDB so a reload can
// paint immediately from cache, then revalidate from the network.
// localforage's `setItem`/`getItem` are async and don't block the main
// thread on large writes.

import localforage from "localforage";
import type { Task } from "@/types/task";

const store = localforage.createInstance({
  name: "annotation-console",
  storeName: "tasks_cache",
});

const CACHE_KEY = "tasks:list";

export interface TasksCacheEntry {
  tasks: Task[];
  cachedAt: number;
}

export async function readTasksCache(): Promise<TasksCacheEntry | null> {
  try {
    const entry = await store.getItem<TasksCacheEntry>(CACHE_KEY);
    return entry ?? null;
  } catch {
    // IndexedDB can be unavailable (private browsing, disabled storage, etc).
    // Treat that as "no cache" rather than crashing the app.
    return null;
  }
}

export async function writeTasksCache(tasks: Task[]): Promise<void> {
  try {
    const entry: TasksCacheEntry = { tasks, cachedAt: Date.now() };
    await store.setItem(CACHE_KEY, entry);
  } catch {
    // Non-fatal: caching is a progressive enhancement.
  }
}
