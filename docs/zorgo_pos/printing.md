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
- **Terminal cleanup** — a job reaching `completed`, or genuinely passing `JOB_EXPIRY_MS`, is deleted from the `jobs` Map, and its tmpfile is deleted via `expo-file-system`'s `File.delete()` (the tmpfile is deleted on *any* failure too, since a retry re-captures a fresh one). A `failed` job that hasn't expired is **not** deleted — see below. No grace period, no cleanup worker — this Map is working memory for the active queue, not a log.
- **Events, finally wired up** — `device.print_failed` now fires for every failure path (previously most were console-only), differentiated by a `reason` string rather than proliferating event names. A `"warning"` fires the moment a job can't resolve a printer (fast signal); the terminal failure/expiry logs at `"error"` (this codebase's highest severity — there is no separate "critical" tier). `order_id` is carried on every event where an order exists, consolidated server-side (`extractOrderId` in `apps/zorgo_backend/services/main_service/src/routes/events.ts`) so it always lands on the events table's `order_id` column and shows up on the order timeline.
- **Health check now asks the hardware** — `Printer.getDeviceStatus()` (a real, non-printing SDK status query) existed as dead code before this. It's now wired into the existing 30-second heartbeat, replacing a check that only ever read a locally-cached boolean that could go stale silently. Both vendors' status implementations now actually inspect the response (online/error/cover/paper flags for Epson; `hasError`/`coverOpen`/`paperEmpty` for Star) instead of treating "the SDK call didn't throw" as the whole signal.
- **Disconnection is confirmed, never assumed** — `complete()` only handles the job side of an outcome (status, log, cleanup); it has no opinion about printer connectivity. A separate `handlePrinterFailure()`, called only by the two call sites that actually attempted hardware contact (print, register-open action), asks a live `getDeviceStatus()` before marking anything disconnected. A capture failure or an expiry never touches printer state at all — they never touched the printer to begin with.
- **A failed job is retryable, not terminal** — only `completed` jobs and jobs that have genuinely passed `JOB_EXPIRY_MS` are deleted. A job that fails for any other reason (capture, print, action) stays in the queue exactly like an unresolved one, and `processNext()`'s own job selection picks it up again on the next drain. This closes what was previously dead code: a `retryFailedJobs()` function existed but could never find anything, because the job it was looking for had already been deleted by the time it ran.
- **A job fails over to a different printer, not just the same dead one** — before picking a job to attempt, `processNext()` re-runs `matchPrinters()` for any job whose current target isn't connected (or was never resolved). If a different printer now matches, the job is re-pointed at it. Previously a job stayed bound to whichever printer it was first assigned to forever, even if a second, healthy printer of the same role was available.
- **A job's own failure never re-enters itself in the same breath** — `complete()` still triggers `processNext()` immediately so *other* waiting jobs aren't blocked, but it excludes the job that just failed from that specific call. Retrying that job waits for the next real external trigger (health-check tick, reconnect, new enqueue) instead of looping on itself synchronously — this is what a fully-broken printer would otherwise do hundreds of times over 30 minutes.
- **The 30-second health-check heartbeat (**`posHealthChecks.ts`**) is a full participant in recovery, not just a read-only monitor** — it was previously a second, silent door into "printer marked disconnected" that never told the reconcile loop to start (a job could go permanently unretried if the heartbeat, not a job failure, was what first noticed the printer was gone). It now calls the same reconcile trigger `handlePrinterFailure` does, and drains the queue every tick regardless of outcome — this is the fallback that catches a job that failed while its printer never actually looked disconnected to us.
- **Staff-initiated prints must use** `source: "manual"`**, not** `autoPrintOrder` — `matchPrinters` filters by `acceptsAutoPrint` vs `acceptsManualPrint` depending on `source`, and those are independently configurable per printer. Two call sites (`OrderInfoModal`'s "Kitchen" button, `BottomNavbar`'s post-edit reprint) were wired to `autoPrintOrder()`, so a printer configured for manual-only prints would silently never receive them. Fixed via a new `printKitchenTicket()` (manual, mirrors `printCustomerReceipt`); `autoPrintOrder` is now reserved for the actual unattended incoming-order listener.



## Failure path map

This is a maintained artifact, not a snapshot — when a new silent-failure path is found, add the node/edge it took, not just a prose bug report. A `-.->` dashed edge marks an open gap (detected, but the response is wrong or missing); solid edges are closed. When a gap closes, change its edge to solid and add a row to the changelog table below instead of deleting the history.

```mermaid
flowchart TD
    REQ(["Print requested"]) --> MATCH{"matchPrinters finds\na printer right now?"}
    MATCH -- yes --> RESOLVED["pending\ntargetPrinterId set"]
    MATCH -- no --> UNRESOLVED["pending\ntargetPrinterId = null"]

    UNRESOLVED -- "warn: print_failed\nreason=no_printer_available" --> DRAIN{{"drain trigger:\nconnect / health-check tick /\nnew enqueue / reconcile backoff"}}
    RETRYABLE -- "current target down\nor never resolved" --> DRAIN
    DRAIN -- "matchPrinters finds a printer\n(possibly a different one\nthan originally assigned)" --> RESOLVED
    DRAIN -- "still no match" --> RECONCILE_LOOP{{"reconcile backoff\n(5s → 60s)"}}
    RECONCILE_LOOP -.-> DRAIN

    UNRESOLVED -- "30 min elapsed,\nstill no match" --> EXPIRE
    RETRYABLE -- "30 min elapsed,\nnever succeeded" --> EXPIRE(("expired"))

    RESOLVED --> CAPTURING["capturing"]

    CAPTURING -- "UI captureRef() rejects" --> CAP_FAIL(("failed:\ncapture"))
    CAPTURING -- "15s elapse,\nnever resolves" --> CAP_TIMEOUT(("failed:\ncapture timeout"))
    CAPTURING -- "captureRef() resolves" --> CAPTURED["captured"] --> PRINTING["printer.print() called"]

    PRINTING -- "print() throws\nor returns failure" --> PRINT_FAIL(("failed:\nprint"))
    PRINTING -- "print() succeeds" --> COMPLETED(["completed"])

    RESOLVED -- "PrinterActionRequest\naction fails" --> ACTION_FAIL(("failed:\naction"))
    RESOLVED -- "PrinterActionRequest\naction succeeds" --> COMPLETED

    CAP_FAIL & CAP_TIMEOUT & PRINT_FAIL & ACTION_FAIL -- "error: print_failed\nreason=<specific>" --> RETRYABLE["failed\n— kept in queue, not deleted"]
    EXPIRE --> TERMINAL["terminal: failed"]
    COMPLETED --> TERMINAL2["terminal: completed"]
    TERMINAL --> CLEANUP["job + tmpfile deleted"]
    TERMINAL2 --> CLEANUP

    PRINT_FAIL --> ARBITRATE{"handlePrinterFailure:\nlive getDeviceStatus() check"}
    ACTION_FAIL --> ARBITRATE
    ARBITRATE -- "printer confirms unhealthy" --> DISCONNECT[["printer marked disconnected\n+ reconcile triggered"]]
    ARBITRATE -- "printer reports fine\n(e.g. paper jam, cover open)" --> LEAVE["printer state untouched\n— reason already logged above"]

    HEALTH_TICK{{"posHealthChecks 30s heartbeat:\nlive getDeviceStatus() on every\ncached-connected printer"}} -- "a printer fails its own check" --> DISCONNECT
    HEALTH_TICK -- "every tick, regardless of outcome" --> DRAIN
```



`CAP_FAIL`**,** `CAP_TIMEOUT`**, and** `EXPIRE` **never reach** `ARBITRATE` **at all** — capture and expiry never contact the printer, so there's nothing to ask. Only `PRINT_FAIL`/`ACTION_FAIL` (the two paths that actually attempted hardware contact) go through arbitration, and even then, disconnection is only declared once a live status check confirms it — never assumed from the failure alone.

`RETRYABLE` **is the node that used to not exist** — every failure kind used to fall straight into `TERMINAL`/`CLEANUP` (deleted on the spot), which meant nothing could ever retry it regardless of cause. Now only `EXPIRE` reaches `TERMINAL`. A `RETRYABLE` job loops back through `DRAIN` — the same re-resolution `UNRESOLVED` jobs already used — so it can land on a *different* printer than the one that just failed it, not only the one it started with.

`HEALTH_TICK` **is the door that used to be silent** — it could mark a printer disconnected without ever telling the reconcile loop to start, so a job could sit unretried indefinitely even while being watched. It now shares the same reconcile trigger as `ARBITRATE`'s disconnect edge, and drains the queue on every tick unconditionally.

### Changelog


| Date    | Gap                                                                                                                                                                                                                                                                                                                  | Fix                                                                                                                                                                                                                                             | Nodes/edges affected                                                                                           |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 7/16/26 | `buildJob` silently dropped requests with no matching printer — no job, no log, no retry                                                                                                                                                                                                                             | Always creates a job (`targetPrinterId: null`), lazy-resolved later                                                                                                                                                                             | `REQ` → `MATCH` → `UNRESOLVED` path didn't exist before                                                        |
| 7/16/26 | Retry only happened if some *other* job failed afterward; manual reconnect didn't resume anything                                                                                                                                                                                                                    | Drain triggers on connect/discover + continuous backoff-driven reconcile while any job is unresolved                                                                                                                                            | `DRAIN` node                                                                                                   |
| 7/16/26 | 3-attempt cap didn't map onto "keep trying whenever a printer reconnects"                                                                                                                                                                                                                                            | Flat 30-minute expiry                                                                                                                                                                                                                           | `EXPIRE` node                                                                                                  |
| 7/16/26 | Every failure path was console-only or silent                                                                                                                                                                                                                                                                        | `print_failed` event now fires on every terminal path + the early unresolved case                                                                                                                                                               | `warn`/`error` edge labels                                                                                     |
| 7/16/26 | Captured tmpfiles and completed/failed jobs accumulated forever                                                                                                                                                                                                                                                      | Both deleted at terminal state                                                                                                                                                                                                                  | `CLEANUP` node                                                                                                 |
| 7/16/26 | Every failure kind (capture, capture timeout, expiry, print, action) unconditionally marked the target printer disconnected and triggered reconcile — even capture/expiry, which never touch the printer at all, and even print/action failures caused by something other than disconnection (paper jam, cover open) | Split into `complete()` (job status/log/cleanup only, no printer-state opinion) + `handlePrinterFailure()` (called only by the two call sites that actually contacted hardware; asks a live `getDeviceStatus()` before declaring disconnection) | `ARBITRATE`/`DISCONNECT`/`LEAVE` nodes replace the old unconditional `DISCONNECT` edge from every failure kind |
| 7/16/26 | Epson's health check only checked "did the SDK call throw," never inspecting the actual status content (online/error/cover/paper flags); Star's had the same shallow ceiling for the same reason                                                                                                                     | Both `onGetDeviceStatus()` implementations now inspect the real status fields and throw (surfacing as a failed check) on a genuine problem                                                                                                      | Feeds `ARBITRATE` and the health heartbeat                                                                     |
| 7/16/26 | `notifyStepUpdate`'s `"print"` step was dead code — never called by anything real                                                                                                                                                                                                                                    | Removed; `notifyStepUpdate` now only accepts `"capture"`                                                                                                                                                                                        | n/a — was never a reachable path                                                                               |
| 7/16/26 | `posHealthChecks.ts`'s 30s heartbeat could mark a printer disconnected without ever starting the reconcile loop — a job could sit unretried indefinitely if the heartbeat, not a job failure, was what first noticed the printer was gone                                                                            | Heartbeat now calls the same reconcile trigger `handlePrinterFailure` does                                                                                                                                                                      | `HEALTH_TICK` → `DISCONNECT` edge added                                                                        |
| 7/16/26 | `complete()` deleted a job from the queue immediately on `"failed"`, identical to `"completed"` — the separate `retryFailedJobs()` function that was supposed to retry it could never find it, because it was already gone. No failure of any kind was ever actually retried                                         | `"failed"` jobs are no longer deleted — only `"completed"` and genuinely-expired jobs are. `processNext()`'s own selection picks failed jobs back up, same as unresolved ones. `retryFailedJobs()` deleted as dead weight                       | `RETRYABLE` node replaces the old direct edge into `TERMINAL`/`CLEANUP` from every failure kind                |
| 7/16/26 | Once a failed job was made retryable, `complete()`'s own cascade would immediately re-select and re-attempt the same job in the same synchronous chain — a persistently broken printer would retry hundreds of times in rapid succession over 30 minutes instead of waiting for a real external trigger              | `processNext()` takes an `excludeJobId` so a job's own failure doesn't re-enter itself; the next external drain (health tick, reconnect, new enqueue) picks it up instead                                                                       | n/a — internal to the `RETRYABLE` → `DRAIN` loop, not a new node                                               |
| 7/16/26 | A job stayed bound to whichever printer it was first assigned to forever — if that printer died permanently while a second, equally-eligible printer was healthy, the job just kept retrying the dead one until expiry                                                                                               | `processNext()` re-runs `matchPrinters()` for any job whose current target isn't connected and re-points it at whichever printer matches now                                                                                                    | `DRAIN → RESOLVED` edge now allows a different printer than originally assigned                                |
| 7/16/26 | Two staff-initiated print actions (`OrderInfoModal`'s "Kitchen" button, `BottomNavbar`'s post-edit reprint) were wired to `autoPrintOrder()` (`source: "auto"`), so a printer configured for manual-only prints would silently never receive them                                                                    | Added `printKitchenTicket()` (manual); both call sites now use it. `autoPrintOrder` is reserved for the real unattended incoming-order listener                                                                                                 | n/a — a call-site bug in `matchPrinters`'s existing auto/manual filter, not a new path                         |




## Operating philosophy

- **A print request is a commitment, not a best-effort attempt.** The system should never again discard one because the physical printer wasn't ready at that exact instant. If it can't print now, it queues and keeps trying until it either succeeds or genuinely goes stale.
- `null` **means "checked, and there was none" — never "didn't bother to check."** `targetPrinterId: string | null` and `printer_id: z.string().nullable()` (not `.optional()`) are deliberate: omission and explicit absence are different claims, and this system only makes the second one.
- **One event,** `reason` **differentiates.** Resist creating a new event name per failure cause. `device.print_failed` with a free-text `reason` is the pattern — extend it before you fork it.
- **Reuse the matching/routing logic, don't re-derive it.** `matchPrinters()` is the single definition of "which printer(s) can serve this request." Both enqueue-time fan-out and process-time lazy resolution call it. If routing rules change, they change in one place.
- **The events log is the durable record; in-memory state is not.** `PrinterStore.jobs` is deliberately ephemeral — a `failed` job lingers only long enough to get a retry, and everything is gone once `completed` or expired. If you need history, it's in the events table, not this Map.
- **This file was written with a** `do NOT change anything in this file unless you can test your changes with a printer` **warning already in it** (`PrinterStore.ts`). That warning is still true. Everything in this pass was built and verified with mocked hardware (`react-native-star-io10`/`react-native-esc-pos-printer` stubbed at the module boundary, fake `Printer` objects standing in for real ones) — real-hardware validation on an actual tablet, with an actual printer, through an actual shift, has not happened yet. Treat this as strongly-tested-in-theory, not field-proven.



## Known gaps and ideas for later

Being honest about what this pass did *not* close:

- **No UI-facing indicator yet.** The health check now produces a real, trustworthy signal, and it updates real `PrinterStore` state — but no POS screen surfaces it to staff yet. That was explicitly scoped as a "later pass," not forgotten.
- **No alerting.** Events are queryable on the dev portal (severity, order_id, reason all filterable), but nothing pages anyone on a critical event. Someone has to go look.
- **No backpressure/max queue depth.** Deliberately not built — the 30-minute expiry was judged sufficient for this codebase's actual order volume during an outage. Revisit if a location's outage + volume combination ever produces a queue depth that itself becomes a problem before jobs expire.
- **The native SDK layer itself wasn't audited for leaks.** `Printer.ts`'s `starPrinterMutexes` map and similar per-printer bookkeeping weren't examined for unbounded growth the way `PrinterStore.jobs` was. If instability persists after this pass, look there next.
- **The two vendor flows (Star/Epson) are unified at the queue layer, not the implementation layer.** `matchPrinters`/`complete`/the event system are vendor-agnostic now, but `Printer.ts`'s actual per-vendor capture/print/status code remains quite different between the two. Consolidating that is a separate, larger effort.
- **A single job randomly failing inside an otherwise-healthy batch (multiple jobs fired at once, printer connected the whole time) is still unexplained.** The JS-level queue and capture pipeline were traced end-to-end and found airtight — `isProcessing` genuinely can't be observed false by two concurrent callers, and the capture surface's generation guards correctly ignore stale callbacks. The leading suspect is the native layer: `Printer.ts`'s `withPrinter()` waits a fixed `150ms` after every `close()`/`dispose()` on the assumption the physical port has released by then, and a rapid burst of back-to-back print cycles is exactly the condition that could violate that on real hardware. Confirming this needs a real-hardware timing test, not more code reading.
- `reconcilePrinters`**'s model-fallback matching can clobber a printer's saved config.** If two printers of the same model both "vanish" in the same reconcile pass, both can match the same rediscovered printer — the second match silently overwrites the first's saved config and dispatches `connectPrinter` twice for one device. Needs a specific coincidence (two same-model printers dropping at once) to trigger; not yet fixed.
- `buildJob`**'s per-printer category filter can drop a request with zero trace.** If a printer's `acceptedCategoryIds` filters out every item in an order and it was the only matched printer, `buildJob` returns nothing and nothing is logged — no job, no warning, no signal anywhere that a print was requested and silently dropped. May be intentional (that printer shouldn't get that order), but as written it's indistinguishable from the class of bug this whole doc is about. Not yet fixed.
- **Job selection isn't printer-aware.** `processNext` picks the first eligible job in Map insertion order, not per-printer. If one printer has several jobs stuck retrying and a second, healthy printer has jobs waiting, the stuck printer's jobs can get re-picked (and re-fail-fast) ahead of the healthy printer's job on repeated triggers — a latency delay, not starvation, but real. Not yet fixed.

