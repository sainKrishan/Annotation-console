// src/components/TaskSummary.tsx
"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { useTaskSummary } from "@/hooks/useTaskSummary";

// The stream deliberately contains raw HTML, including <img onerror=...> and
// <script>. The safe rendering pipeline is:
//   markdown text -> remark (parse) -> rehype-raw (turn embedded raw HTML
//   into real HTML nodes) -> rehype-sanitize (strip anything not on the
//   allowlist: scripts, event handlers, etc.) -> render.
// rehype-raw runs BEFORE rehype-sanitize so that the HTML it introduces is
// still subject to sanitization — sanitizing first would do nothing, since
// at that point the HTML is still inert markdown text.
const sanitizeSchema = {
  ...defaultSchema,
  // Explicitly drop anything script-like or event-handler-like even if a
  // future schema change loosens the default allowlist.
  tagNames: (defaultSchema.tagNames ?? []).filter((tag) => tag !== "script" && tag !== "style"),
  attributes: {
    ...defaultSchema.attributes,
    "*": (defaultSchema.attributes?.["*"] ?? []).filter(
      (attr) => !(typeof attr === "string" && attr.toLowerCase().startsWith("on"))
    ),
  },
};

export function TaskSummary({ taskId }: { taskId: string }) {
  const { text, status, error } = useTaskSummary(taskId);

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
        {status === "streaming" && <span>Streaming summary…</span>}
        {status === "done" && <span>Summary complete</span>}
        {status === "error" && <span className="text-red-600">{error}</span>}
      </div>
      <div className="prose prose-sm max-w-none rounded border border-gray-200 bg-white p-4">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        >
          {text}
        </ReactMarkdown>
      </div>
    </div>
  );
}
