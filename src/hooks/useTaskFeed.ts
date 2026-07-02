// src/hooks/useTaskFeed.ts
"use client";

import { useEffect, useRef } from "react";
import { useAppDispatch } from "@/store/hooks";
import { applyFeedEvent, setConnectionStatus } from "@/store/tasksSlice";
import type { TaskFeedEvent } from "@/types/task";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:4000/ws";

const INITIAL_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 10_000;

function isTaskFeedEvent(value: unknown): value is TaskFeedEvent {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (v.kind === "task.updated" || v.kind === "task.assigned" || v.kind === "annotation.created") &&
    typeof v.payload === "object" &&
    v.payload !== null
  );
}

/**
 * Subscribes to the mock server's WebSocket event stream and dispatches
 * each event into the tasks slice. Reconnects with capped exponential
 * backoff on close/error. Events that reference a task id we haven't
 * loaded yet are queued by the reducer and replayed once that task lands.
 */
export function useTaskFeed() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let socket: WebSocket | null = null;
    let backoff = INITIAL_BACKOFF_MS;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    function connect() {
      if (cancelled) return;
      dispatch(setConnectionStatus(backoff === INITIAL_BACKOFF_MS ? "connecting" : "reconnecting"));

      socket = new WebSocket(WS_URL);

      socket.onopen = () => {
        backoff = INITIAL_BACKOFF_MS; // reset backoff after a successful connect
        dispatch(setConnectionStatus("open"));
      };

      socket.onmessage = (event) => {
        try {
          const parsed: unknown = JSON.parse(event.data);
          if (isTaskFeedEvent(parsed)) {
            dispatch(applyFeedEvent(parsed));
          }
        } catch {
          // Malformed frame — ignore rather than crash the socket handler.
        }
      };

      socket.onclose = () => {
        if (cancelled) return;
        dispatch(setConnectionStatus("reconnecting"));
        reconnectTimer = setTimeout(connect, backoff);
        backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
      };

      socket.onerror = () => {
        // onclose will fire right after and drive the reconnect; just make
        // sure we don't leave a half-open socket behind.
        socket?.close();
      };
    }

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      dispatch(setConnectionStatus("closed"));
      socket?.close();
    };
  }, [dispatch]);
}
