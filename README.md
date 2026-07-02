# Annotation Activity Console

A frontend console for annotator task activity: a filterable/sortable task
list backed by normalized, messy backend data; live updates over WebSocket;
and a per-task AI summary streamed from an SSE endpoint and rendered as
sanitized markdown.

See `DECISIONS.md` for the reasoning behind the key choices, exactly where
untrusted content is sanitized, the caching strategy, and a bug-by-bug
writeup of the Part 2 fixes.

## Requirements

- Node.js 18+ (tested on Node 22)

## 1. Start the mock server

In one terminal:

```bash
cd mock-server
npm install
npm run mock
```

This serves REST on `http://localhost:4000`, WebSocket on
`ws://localhost:4000/ws`, and the streaming summary endpoint at
`/api/tasks/:id/summary`. Leave it running.

## 2. Start the app

In a second terminal, from the project root:

```bash
npm install
cp .env.local.example .env.local   # defaults already point at localhost:4000
npm run dev
```

Open `http://localhost:3000`.

## 3. Run tests

```bash
npm test
```

Covers: the normalizer (`src/lib/normalize.test.ts`), a memoized selector
(`src/store/selectors.test.ts`), and an RTL component-interaction test that
filtering updates the visible rows (`src/components/__tests__/TaskFilters.test.tsx`).

## Notes

- The mock server's `/api/tasks` endpoint accepts `type`/`status` query
  params but doesn't actually apply them server-side (see appendix source),
  so filtering/search/sort happen client-side over whatever pages have been
  loaded via the "Load more" button. Pagination itself is real and
  server-driven.
- The task list is cached to IndexedDB (via `localforage`) after every
  successful fetch, and reloading the page paints from that cache
  immediately (labeled "showing cached data…") before revalidating from the
  network.
- The AI summary panel opens when you select a task, streams in
  incrementally, and is rendered through a markdown → raw-HTML → sanitize
  pipeline (`react-markdown` + `rehype-raw` + `rehype-sanitize`) so the
  deliberately-injected `<script>`/`onerror` payload from the mock never
  executes.
- `buggy/TaskTicker.tsx` is left untouched for reference; the fixed version
  is `src/components/TaskTicker.tsx` (not wired into the main page, since
  it wasn't part of Part 1 — see `DECISIONS.md` for the bug writeup).
