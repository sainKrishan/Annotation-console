# DECISIONS.md

## Key decisions & tradeoffs

**Thunks over RTK Query.** I used `createAsyncThunk` for `fetchTasksPage` rather
than RTK Query. RTK Query would have been a reasonable choice and would have
given me caching/invalidation for free, but this app has two other data
sources that don't fit RTK Query's request/response model at all — a raw
WebSocket feed and an SSE markdown stream — plus a custom IndexedDB
cache-then-revalidate flow. Mixing "RTK Query for REST, hand-rolled hooks for
WS/SSE, hand-rolled IndexedDB glue" felt like more moving parts than one
`tasks` slice with a couple of thunks and a couple of custom hooks, all
dispatching into the same reducer. If this grew a lot more REST surface I'd
reconsider.

**Normalization approach.** `normalize.ts` is a pure function,
`normalizeTask(raw: unknown): Task`, that never throws and never drops a row.
Every messy field (status casing, mixed timestamp formats, string-or-number
counts, null assignees, unknown `type`) gets a dedicated normalizer that
either produces a trustworthy value or falls back to a safe default *and*
appends a human-readable string to a `warnings: string[]` array on the task.
The UI surfaces that (a small ⚠︎ in the table, a warnings box in the detail
panel) instead of hiding the fact that some row was garbage. I added
`"unknown"` as a real member of the `TaskStatus` union rather than
silently mapping bad statuses to `"todo"` — an annotator seeing "unknown"
is a very different (and more honest) signal than a task that looks like
it's simply not started.

**Typing the messy data.** `Task` is a discriminated union on `type`
(`"image" | "audio" | "text" | "unknown"`), with the `"unknown"` branch
carrying an extra `originalType: string` field so we never lose the raw
value even when we can't model it. `status` is a closed enum including
`"unknown"`. There's exactly one `any` in the codebase's shape: none —
`normalize.ts` takes `unknown` at the boundary and narrows explicitly.

**Real-time merge strategy.** `useTaskFeed` owns the WebSocket lifecycle
(connect, reconnect with capped exponential backoff, teardown on unmount)
and does nothing but parse + dispatch. All event-application logic lives in
the `tasks` reducer (`applyFeedEvent`), so it's covered by the same
normalization/state-shape guarantees as REST data and is easy to unit test
in isolation from the socket. The mock deliberately emits events for task
ids beyond what's loaded (`t120`..`t136`-ish via `120 + n % 17`); rather
than dropping those, the reducer queues them per-task in
`pendingEventsByTaskId` and replays them the moment that task is
upserted from a later page fetch (or from cache), so no live update is
ever lost just because of load order.

## Streamed markdown: where sanitization happens

`useTaskSummary` opens an `EventSource` against
`/api/tasks/:id/summary` and appends each decoded chunk to a `text` string
in state as it arrives, so `TaskSummary` re-renders incrementally rather
than waiting for the `done` event.

Rendering pipeline in `TaskSummary.tsx`:

```
markdown text -> remark (parse markdown, remark-gfm for tables/etc)
              -> rehype-raw   (turn embedded raw HTML into real HTML nodes)
              -> rehype-sanitize (strip anything not on the allowlist)
              -> render
```

The two rehype steps run in that order on purpose: `rehype-raw` is what
allows the `<img onerror=...>` and `<script>` tags from the stream to become
actual DOM-shaped nodes at all (by default `react-markdown` treats raw HTML
as inert text and doesn't render it); `rehype-sanitize` then walks that tree
and strips anything not in its schema — `<script>` is removed entirely
(explicitly filtered out of `tagNames` on top of the default schema), and
every `on*` event-handler attribute (`onerror`, `onclick`, ...) is stripped
from every remaining element. Sanitizing without `rehype-raw` would do
nothing (there'd be no HTML tree yet to sanitize — it'd still be markdown
text); running `rehype-raw` without `rehype-sanitize` is the actual XSS bug.
I verified this manually against the mock's payload (which literally
includes an `onerror` XSS image and a `<script>alert(...)</script>` block)
by confirming neither `alert()` fires and the rendered output shows no
`<script>` or `onerror` in the DOM inspector.

Switching tasks mid-stream: the effect in `useTaskSummary` closes the
previous `EventSource` (`sourceRef.current?.close()`) before opening a new
one and on every cleanup, so an old stream can never append chunks onto the
newly-selected task's summary. A stream error moves state to `"error"` and
is shown inline rather than silently leaving a half-built summary on screen.

## IndexedDB caching approach

`src/lib/indexeddb.ts` wraps `localforage` with two functions,
`readTasksCache`/`writeTasksCache`, storing `{ tasks, cachedAt }` under one
key. On mount, `page.tsx` dispatches `hydrateFromCache()` and
`fetchTasksPage({ page: 1 })` back-to-back: the cache hydration reducer
only applies if the network fetch hasn't already succeeded (checked via
`state.status !== "succeeded"`), so if the network responds first there's no
flicker back to stale data, and if the cache resolves first the user sees
*something* immediately instead of a blank loading screen. The header shows
an explicit "showing cached data from HH:MM:SS" badge whenever
`origin === "cache"`, so staleness is visible rather than silently
presented as fresh. The badge disappears the moment the network fetch
succeeds and flips `origin` to `"network"`. Writes happen via
`persistTasksSnapshot`, fired after every successful network fetch, and
`localforage.setItem` is itself async/non-blocking, so large writes don't
block the main thread.

## What I handled vs. deliberately skipped

Handled: all five messy-data cases called out in the prompt (type,
status casing, mixed timestamp formats, string counts, null assignee),
pagination, reconnects, out-of-order/unknown-task events, mid-stream task
switching, and loading/error/empty/partial states (partial = per-row
warning badges for tasks that needed a fallback).

Deliberately skipped / simplified: server-side filtering — the mock's
`/api/tasks` endpoint accepts `type`/`status` query params but never
actually reads them, so filtering is done client-side over whatever pages
have been loaded so far via "Load more" pagination, rather than building a
fake server-filter contract the real server doesn't honor. I also didn't
implement optimistic "assign to me," virtualization, `redux-persist`, a
metrics chart, or caching of streamed summaries — these are the explicitly
optional bonus items and the core was the priority given the two-day
budget.

## What I'd do next with more time

- Fetch subsequent pages automatically in the background (instead of a
  manual "Load more") once the list is idle, so filters/search feel like
  they're operating over the full dataset sooner.
- Cache streamed summaries per task in IndexedDB so revisiting a task
  renders instantly instead of re-streaming.
- Add a small tasks-per-status bar chart driven by the existing
  `selectTaskCounts` selector.
- Property-based tests for `normalize.ts` (fast-check) given how much of its
  job is "handle every weird shape gracefully."

## AI usage

I used AI assistance to scaffold boilerplate (Next.js config files, the
Jest/ts-jest wiring, and first drafts of the Tailwind class lists) and to
sanity-check the rehype-raw → rehype-sanitize ordering against
`react-markdown`'s docs before relying on it for the XSS-sensitive path. I
verified the sanitization behavior directly against the mock server's
payload (confirmed no `alert()` fires and no `<script>`/`on*` attributes
survive in the rendered DOM) rather than trusting the library
configuration on faith, and worked through the reducer/selector logic and
the `TaskTicker` bug fixes by hand since those are exactly the pieces I
need to be able to defend and modify live in the interview.

---

# Part 2: Bug hunt — `buggy/TaskTicker.tsx`

Fixed version lives at `src/components/TaskTicker.tsx`. Four distinct bugs,
labeled to match the comments in the file:

**(A) Stale closure in the ticking interval.** `setInterval` calls
`setTick(tick + 1)` inside an effect with an empty dependency array, so
`tick` is captured once at mount and is always `0` inside the closure —
every tick sets state to `1`, forever, rather than actually incrementing.
Fix: use the functional updater `setTick((t) => t + 1)`, which reads the
latest state instead of a stale closed-over value.

**(B) Unsafe/unsynchronized fetch effect.** Three problems in one effect:
(1) it fires on mount with `selectedId === null`, hitting
`/api/tasks/null`; (2) `prev.push(t)` mutates the state array in place
instead of returning a new array, which is unsafe with React state and can
produce dupes/skipped renders; (3) there's no guard against out-of-order
responses, so quickly selecting task A then task B can have A's slower
response resolve after B's and overwrite the list with stale data. Fix:
early-return when `selectedId` is falsy, use an `ignore` flag set in the
cleanup function to drop stale responses, and replace-or-append by `id`
instead of pushing (`[...prev.filter(p => p.id !== t.id), t]`).

**(C) Mutating sort on every render.** `tasks.sort(...)` mutates the
`tasks` array returned by `useState` in place, outside of `setState`. This
is a correctness landmine: React may not know the array "changed," and
combined with bug (B)'s direct mutation it compounds into inconsistent
renders. Fix: sort a shallow copy, `[...tasks].sort(...)`.

**(D) Index used as list `key`.** `key={i}` on a list that gets re-sorted
newest-first on every render means React matches DOM nodes by position, not
identity — rows can appear to "jump" content, retain stale click handlers,
or skip re-render when the underlying task at a given index changes. Fix:
`key={t.id}`, which is stable across re-sorts.
