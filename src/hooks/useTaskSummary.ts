// src/hooks/useTaskSummary.ts
"use client";

import { useEffect, useRef, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000";

export type SummaryStatus = "idle" | "streaming" | "done" | "error";

interface SummaryState {
  text: string;
  status: SummaryStatus;
  error: string | null;
}

/**
 * Streams the markdown summary for `taskId` from the SSE endpoint,
 * appending chunks as they arrive so the caller can render incrementally.
 * Switching `taskId` cancels the in-flight stream for the previous task.
 */
export function useTaskSummary(taskId: string | null): SummaryState {
  const [state, setState] = useState<SummaryState>({ text: "", status: "idle", error: null });
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Always tear down any previous stream first — this is what makes
    // switching tasks mid-stream safe.
    sourceRef.current?.close();
    sourceRef.current = null;

    if (!taskId) {
      setState({ text: "", status: "idle", error: null });
      return;
    }

    setState({ text: "", status: "streaming", error: null });

    const es = new EventSource(`${API_BASE}/api/tasks/${taskId}/summary`);
    sourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const chunk: string = JSON.parse(event.data);
        setState((prev) => ({ ...prev, text: prev.text + chunk }));
      } catch {
        // ignore malformed chunk rather than aborting the whole stream
      }
    };

    es.addEventListener("done", () => {
      setState((prev) => ({ ...prev, status: "done" }));
      es.close();
    });

    es.onerror = () => {
      setState((prev) => ({ ...prev, status: "error", error: "Summary stream failed" }));
      es.close();
    };

    return () => {
      es.close();
      if (sourceRef.current === es) sourceRef.current = null;
    };
  }, [taskId]);

  return state;
}
