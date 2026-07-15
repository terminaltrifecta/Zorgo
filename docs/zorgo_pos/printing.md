# Printing

## Where this started

Printing was the most complained-about part of the POS. Orders occasionally never printed, tablets got flaky after a long shift, and there was close to zero visibility into why — the printer system was invisible except for the connect/disconnect UI. Three hypotheses kicked off the investigation:

1. Rendering the receipt via `ViewShot` was suspected of leaking memory and causing crashes on busy tablets.
2. The two printer vendor flows (Star, Epson) had unmapped failure points with no logging.
3. The existing events system (`packages/zorgo/universal/log/events/`) wasn't being used for any of this, despite being the one tool that could give real answers.

## What was actually true (not what was guessed)

Research before writing any code overturned the first hypothesis and found the real problem was structural, not a leak in the guessed place:

- `Receipt.tsx` doesn't even touch `ViewShot`. The real capture host (`PosHiddenPrintSurfaces.tsx`) mounts a fresh `ViewShot`/`Receipt` tree per job via a React `key`, and unmounts cleanly. No accumulating component trees.
- The real, confirmed leaks were: an unbounded `jobs: Map<string, PrintJob>` in `PrinterStore` that nothing ever pruned, and every captured receipt PNG (`captureRef(..., { result: "tmpfile" })`) being written to disk and never deleted. Both are now fixed (see below) — but neither is the mechanism originally suspected.
- The actual root cause of dropped orders wasn't a leak at all: `buildJob` required a matching, currently-connected printer to exist **at the exact moment** a print was requested. If none did — printer mid-reconnect, wrong mode connected, anything — the request was discarded with a `console.error` and never created a job. No queue, no retry, no record. A busy rush with one flaky printer didn't mean "orders retry slowly," it meant "orders vanish the instant the printer blips."
- Retry, where it existed, was decorative: a failed job only retried if some *other* job happened to fail afterward and a printer happened to be connected at that moment. Manually reconnecting a printer from Settings didn't resume anything.

## The current architecture

The core change: **a print request is always accepted.** `buildJob` never returns nothing. If no printer matches right now, it still creates a `PrintJob` with `targetPrinterId: null`, and the processor takes over from there:

- **Lazy resolution** — `processNext()` re-runs the same printer-matching logic (`matchPrinters`, shared with `buildJob` so there's one definition of "what counts as a match") against an unresolved job every time it's invoked, resolving `targetPrinterId` once a match appears.
- **Drain triggers** — `connectPrinter` success calls `processNext()` directly. A background reconcile/backoff loop (5s → 60s cap, pre-existing infrastructure, now actually reachable without a prior failure) also keeps trying while any job is stuck unresolved.
- **Flat 30-minute expiry** replaces the old 3-attempt cap. Attempts don't map cleanly onto "keep trying whenever a printer reconnects" — a printer down for 45 minutes shouldn't mean 3 attempts burn through in the first few seconds. A job now dies of old age, not attempt count, and does so honestly (logged, not silently capped).
- **Terminal cleanup** — a job reaching `completed`/`failed` is deleted from the `jobs` Map immediately, and its tmpfile is deleted via `expo-file-system`'s `File.delete()`. No grace period, no cleanup worker — this Map is working memory for the active queue, not a log.
- **Events, finally wired up** — `device.print_failed` now fires for every failure path (previously most were console-only), differentiated by a `reason` string rather than proliferating event names. A `"warning"` fires the moment a job can't resolve a printer (fast signal); the terminal failure/expiry logs at `"error"` (this codebase's highest severity — there is no separate "critical" tier). `order_id` is carried on every event where an order exists, consolidated server-side (`extractOrderId` in `apps/zorgo_backend/services/main_service/src/routes/events.ts`) so it always lands on the events table's `order_id` column and shows up on the order timeline.
- **Health check now asks the hardware** — `Printer.getDeviceStatus()` (a real, non-printing SDK status query) existed as dead code before this. It's now wired into the existing 30-second heartbeat, replacing a check that only ever read a locally-cached boolean that could go stale silently. Both vendors' status implementations now actually inspect the response (online/error/cover/paper flags for Epson; `hasError`/`coverOpen`/`paperEmpty` for Star) instead of treating "the SDK call didn't throw" as the whole signal.
- **Disconnection is confirmed, never assumed** — `complete()` only handles the job side of a terminal outcome (status, log, cleanup); it has no opinion about printer connectivity. A separate `handlePrinterFailure()`, called only by the two call sites that actually attempted hardware contact (print, register-open action), asks a live `getDeviceStatus()` before marking anything disconnected. A capture failure or an expiry never touches printer state at all — they never touched the printer to begin with.

## Failure path map

This is a maintained artifact, not a snapshot — when a new silent-failure path is found, add the node/edge it took, not just a prose bug report. A `-.->` dashed edge marks an open gap (detected, but the response is wrong or missing); solid edges are closed. When a gap closes, change its edge to solid and add a row to the changelog table below instead of deleting the history.

```mermaid
flowchart TD
    REQ(["Print requested"]) --> MATCH{"matchPrinters finds\na printer right now?"}
    MATCH -- yes --> RESOLVED["pending\ntargetPrinterId set"]
    MATCH -- no --> UNRESOLVED["pending\ntargetPrinterId = null"]

    UNRESOLVED -- "warn: print_failed\nreason=no_printer_available" --> DRAIN{{"drain trigger:\nconnect / discover / reconcile backoff"}}
    DRAIN -- "printer now matches" --> RESOLVED
    DRAIN -- "30 min elapsed,\nstill no match" --> EXPIRE

    RESOLVED --> CAPTURING["capturing"]

    CAPTURING -- "UI captureRef() rejects" --> CAP_FAIL(("failed:\ncapture"))
    CAPTURING -- "15s elapse,\nnever resolves" --> CAP_TIMEOUT(("failed:\ncapture timeout"))
    CAPTURING -- "captureRef() resolves" --> CAPTURED["captured"] --> PRINTING["printer.print() called"]

    PRINTING -- "print() throws\nor returns failure" --> PRINT_FAIL(("failed:\nprint"))
    PRINTING -- "print() succeeds" --> COMPLETED(["completed"])

    RESOLVED -- "PrinterActionRequest\naction fails" --> ACTION_FAIL(("failed:\naction"))
    RESOLVED -- "PrinterActionRequest\naction succeeds" --> COMPLETED

    RESOLVED -- "30 min elapse\nbefore ever printing" --> EXPIRE(("failed:\nexpired"))

    CAP_FAIL & CAP_TIMEOUT & PRINT_FAIL & ACTION_FAIL & EXPIRE -- "error: print_failed\nreason=&lt;specific&gt;" --> TERMINAL["terminal: failed"]
    COMPLETED --> TERMINAL2["terminal: completed"]
    TERMINAL --> CLEANUP["job + tmpfile deleted"]
    TERMINAL2 --> CLEANUP

    PRINT_FAIL --> ARBITRATE{"handlePrinterFailure:\nlive getDeviceStatus() check"}
    ACTION_FAIL --> ARBITRATE
    ARBITRATE -- "printer confirms unhealthy" --> DISCONNECT[["printer marked disconnected\n+ reconcile triggered"]]
    ARBITRATE -- "printer reports fine\n(e.g. paper jam, cover open)" --> LEAVE["printer state untouched\n— reason already logged above"]
```

**`CAP_FAIL`, `CAP_TIMEOUT`, and `EXPIRE` never reach `ARBITRATE` at all** — capture and expiry never contact the printer, so there's nothing to ask. Only `PRINT_FAIL`/`ACTION_FAIL` (the two paths that actually attempted hardware contact) go through arbitration, and even then, disconnection is only declared once a live status check confirms it — never assumed from the failure alone.

### Changelog

| Date | Gap | Fix | Nodes/edges affected |
|------|-----|-----|----------------------|
| 2026-07 | `buildJob` silently dropped requests with no matching printer — no job, no log, no retry | Always creates a job (`targetPrinterId: null`), lazy-resolved later | `REQ` → `MATCH` → `UNRESOLVED` path didn't exist before |
| 2026-07 | Retry only happened if some *other* job failed afterward; manual reconnect didn't resume anything | Drain triggers on connect/discover + continuous backoff-driven reconcile while any job is unresolved | `DRAIN` node |
| 2026-07 | 3-attempt cap didn't map onto "keep trying whenever a printer reconnects" | Flat 30-minute expiry | `EXPIRE` node |
| 2026-07 | Every failure path was console-only or silent | `print_failed` event now fires on every terminal path + the early unresolved case | `warn`/`error` edge labels |
| 2026-07 | Captured tmpfiles and completed/failed jobs accumulated forever | Both deleted at terminal state | `CLEANUP` node |
| 2026-07 | Every failure kind (capture, capture timeout, expiry, print, action) unconditionally marked the target printer disconnected and triggered reconcile — even capture/expiry, which never touch the printer at all, and even print/action failures caused by something other than disconnection (paper jam, cover open) | Split into `complete()` (job status/log/cleanup only, no printer-state opinion) + `handlePrinterFailure()` (called only by the two call sites that actually contacted hardware; asks a live `getDeviceStatus()` before declaring disconnection) | `ARBITRATE`/`DISCONNECT`/`LEAVE` nodes replace the old unconditional `DISCONNECT` edge from every failure kind |
| 2026-07 | Epson's health check only checked "did the SDK call throw," never inspecting the actual status content (online/error/cover/paper flags); Star's had the same shallow ceiling for the same reason | Both `onGetDeviceStatus()` implementations now inspect the real status fields and throw (surfacing as a failed check) on a genuine problem | Feeds `ARBITRATE` and the health heartbeat |
| 2026-07 | `notifyStepUpdate`'s `"print"` step was dead code — never called by anything real | Removed; `notifyStepUpdate` now only accepts `"capture"` | n/a — was never a reachable path |

## Operating philosophy

- **A print request is a commitment, not a best-effort attempt.** The system should never again discard one because the physical printer wasn't ready at that exact instant. If it can't print now, it queues and keeps trying until it either succeeds or genuinely goes stale.
- **`null` means "checked, and there was none" — never "didn't bother to check."** `targetPrinterId: string | null` and `printer_id: z.string().nullable()` (not `.optional()`) are deliberate: omission and explicit absence are different claims, and this system only makes the second one.
- **One event, `reason` differentiates.** Resist creating a new event name per failure cause. `device.print_failed` with a free-text `reason` is the pattern — extend it before you fork it.
- **Reuse the matching/routing logic, don't re-derive it.** `matchPrinters()` is the single definition of "which printer(s) can serve this request." Both enqueue-time fan-out and process-time lazy resolution call it. If routing rules change, they change in one place.
- **The events log is the durable record; in-memory state is not.** `PrinterStore.jobs` is deliberately ephemeral (deleted at terminal state). If you need history, it's in the events table, not this Map.
- **This file was written with a `do NOT change anything in this file unless you can test your changes with a printer` warning already in it** (`PrinterStore.ts`). That warning is still true. Everything in this pass was built and verified with mocked hardware (`react-native-star-io10`/`react-native-esc-pos-printer` stubbed at the module boundary, fake `Printer` objects standing in for real ones) — real-hardware validation on an actual tablet, with an actual printer, through an actual shift, has not happened yet. Treat this as strongly-tested-in-theory, not field-proven.

## Known gaps and ideas for later

Being honest about what this pass did *not* close:

- **No UI-facing indicator yet.** The health check now produces a real, trustworthy signal, and it updates real `PrinterStore` state — but no POS screen surfaces it to staff yet. That was explicitly scoped as a "later pass," not forgotten.
- **No alerting.** Events are queryable on the dev portal (severity, order_id, reason all filterable), but nothing pages anyone on a critical event. Someone has to go look.
- **No backpressure/max queue depth.** Deliberately not built — the 30-minute expiry was judged sufficient for this codebase's actual order volume during an outage. Revisit if a location's outage + volume combination ever produces a queue depth that itself becomes a problem before jobs expire.
- **The native SDK layer itself wasn't audited for leaks.** `Printer.ts`'s `starPrinterMutexes` map and similar per-printer bookkeeping weren't examined for unbounded growth the way `PrinterStore.jobs` was. If instability persists after this pass, look there next.
- **The two vendor flows (Star/Epson) are unified at the queue layer, not the implementation layer.** `matchPrinters`/`complete`/the event system are vendor-agnostic now, but `Printer.ts`'s actual per-vendor capture/print/status code remains quite different between the two. Consolidating that is a separate, larger effort.
- **`attempt` on `PrintJob` is now purely informational.** It no longer gates anything (expiry replaced it). Don't assume it caps retries if you're reading this code later — check `createdAt`/`JOB_EXPIRY_MS` instead.
