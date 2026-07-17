# Printing

## Background

Printing was the most complained-about part of the POS: orders occasionally never printed, tablets got flaky after a long shift, and there was near-zero visibility into why. Three hypotheses kicked off the investigation — a `ViewShot` memory leak, unmapped vendor (Star/Epson) failure points, and an events system that existed but wasn't wired up here.

Research overturned the first hypothesis and found the real problems were structural:

- `Receipt.tsx` never touches `ViewShot`. `PosHiddenPrintSurfaces.tsx` mounts a fresh capture tree per job and unmounts cleanly — no accumulating components.
- The real leaks: an unbounded `jobs: Map` that nothing pruned, and every captured receipt PNG written to disk and never deleted. Both fixed (see below).
- The actual root cause of dropped orders: `buildJob` required a matching, currently-connected printer to exist **at the exact moment** a print was requested. If none did, the request was discarded with a `console.error` and never became a job — no queue, no retry, no record.
- Retry, where it existed, was decorative — a failed job only retried if some *other* job happened to fail afterward and a printer happened to be connected at that moment.



## Current architecture

The core change: **a print request is always accepted.** `buildJob` never silently returns nothing — a job is created even with `targetPrinterId: null`, and the processor resolves it lazily from there.

- **Lazy resolution** — `processNext()` re-runs `matchPrinters()` (the single shared definition of "who can serve this job") against every unresolved/retryable job on each call, resolving or re-targeting as printers come and go.
- **Drain triggers** — connect success, the 30s health-check tick, a new enqueue, and a background reconcile/backoff loop (5s → 60s cap) all call `processNext()`, so a job doesn't need another job to fail before it gets retried.
- **Flat 30-minute expiry** replaces the old 3-attempt cap — a job dies of old age (logged), not attempt count.
- **Terminal cleanup** — only `completed` jobs and genuinely-expired `failed` jobs are deleted (and their tmpfile with them). A `failed` job that hasn't expired stays in the queue and gets picked up by the next drain, same as an unresolved job.
- **Events, finally wired up** — `device.print_failed` fires on every failure path with a `reason` string (one event name, not one per cause). `order_id` is carried through to the events table via `extractOrderId` in `apps/zorgo_backend/services/main_service/src/routes/events.ts`.
- **Health check asks the hardware** — the 30s heartbeat now calls the real `getDeviceStatus()` SDK query (previously dead code) instead of trusting a cached boolean, and both vendors' implementations inspect the actual status fields (online/error/cover/paper).
- **Disconnection is confirmed, never assumed** — `complete()` only handles job status/log/cleanup. `handlePrinterFailure()`, called only by the two call sites that actually contacted hardware, asks a live `getDeviceStatus()` before marking a printer disconnected. Capture failures, timeouts, and expiry never touch printer state at all.
- **A job fails over to a different printer** — `processNext()` re-targets any job whose current printer isn't connected by re-running `matchPrinters()`, so a job isn't stuck retrying one dead printer forever if a second, healthy one of the same role exists.
- **A job's own failure doesn't re-enter itself synchronously** — `complete()` still drains other waiting jobs immediately, but excludes the job that just failed via `excludeJobId`. That job waits for the next external trigger instead of retrying itself hundreds of times in the same tick.
- **A hung SDK call can't wedge the whole queue** — `printer.print()` and `printer.openCashRegister()` are guarded by the same timeout mechanism capture already had (`scheduleJobTimeout`, 30s). Without this, a hung call never reaches `complete()`, `isProcessing` stays stuck `true`, and the expiry sweep — gated behind `isProcessing` — stalls for every other job in the queue too, not just the hung one.
- **Category filtering is applied consistently, not just at enqueue time** — a printer's `acceptedCategoryIds` filter is now re-applied on lazy retarget too (previously only checked in `buildJob`), and a printer whose filter would drop every item is skipped and logged rather than silently dropping the request or getting the unfiltered order.
- **Staff-initiated prints use** `source: "manual"` — `printKitchenTicket()` and `printCustomerReceipt()` mirror each other and are wired to the UI's manual actions; `autoPrintOrder()` is reserved for the unattended incoming-order listener, since `matchPrinters` filters on `acceptsAutoPrint` vs `acceptsManualPrint` independently.



## Failure path map

Maintained artifact, not a snapshot — when a new silent-failure path is found, add the node/edge, not just a prose bug report. Dashed edges (`-.->`) mark an open gap; solid edges are closed. When a gap closes, flip the edge and add a changelog row below instead of deleting history.

```mermaid
flowchart TD
    REQ(["Print requested"]) --> MATCH{"matchPrinters finds\na printer right now?"}
    MATCH -- yes --> RESOLVED["pending\ntargetPrinterId set"]
    MATCH -- no --> UNRESOLVED["pending\ntargetPrinterId = null"]

    UNRESOLVED -- "warn: print_failed\nreason=no_printer_available" --> DRAIN{{"drain trigger:\nconnect / health-check tick /\nnew enqueue / reconcile backoff"}}
    RETRYABLE -- "current target down\nor never resolved" --> DRAIN
    DRAIN -- "matchPrinters finds a printer\nwhose category filter doesn't\ndrop the whole order" --> RESOLVED
    DRAIN -- "still no match, or every\nmatch's category filter\nwould drop the order" --> RECONCILE_LOOP{{"reconcile backoff\n(5s → 60s)"}}
    RECONCILE_LOOP -.-> DRAIN

    UNRESOLVED -- "30 min elapsed,\nstill no match" --> EXPIRE
    RETRYABLE -- "30 min elapsed,\nnever succeeded" --> EXPIRE(("expired"))

    RESOLVED --> CAPTURING["capturing"]

    CAPTURING -- "UI captureRef() rejects" --> CAP_FAIL(("failed:\ncapture"))
    CAPTURING -- "15s elapse,\nnever resolves" --> CAP_TIMEOUT(("failed:\ncapture timeout"))
    CAPTURING -- "captureRef() resolves" --> CAPTURED["captured"] --> PRINTING["printer.print() called"]

    PRINTING -- "print() throws\nor returns failure" --> PRINT_FAIL(("failed:\nprint"))
    PRINTING -- "30s elapse,\nprint() never resolves" --> PRINT_TIMEOUT(("failed:\nprint timeout"))
    PRINTING -- "print() succeeds" --> COMPLETED(["completed"])

    RESOLVED -- "PrinterActionRequest\naction fails" --> ACTION_FAIL(("failed:\naction"))
    RESOLVED -- "30s elapse,\naction never resolves" --> ACTION_TIMEOUT(("failed:\naction timeout"))
    RESOLVED -- "PrinterActionRequest\naction succeeds" --> COMPLETED

    CAP_FAIL & CAP_TIMEOUT & PRINT_FAIL & PRINT_TIMEOUT & ACTION_FAIL & ACTION_TIMEOUT -- "error: print_failed\nreason=<specific>" --> RETRYABLE["failed\n— kept in queue, not deleted"]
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



**Only** `PRINT_FAIL`**/**`ACTION_FAIL` **reach** `ARBITRATE` — `CAP_FAIL`, `CAP_TIMEOUT`, `PRINT_TIMEOUT`, `ACTION_TIMEOUT`, and `EXPIRE` never contact the printer (a timeout fires from a bare timer racing the SDK call, not from the call itself failing), so there's nothing to ask. Disconnection is only declared once a live status check confirms it, never assumed from a failure or a timeout alone.

`RETRYABLE` **is the node that used to not exist** — every failure kind used to fall straight into `TERMINAL`/`CLEANUP` on the spot, so nothing could ever retry. Now only `EXPIRE` reaches `TERMINAL`; a `RETRYABLE` job loops back through `DRAIN` and can land on a different printer than the one that just failed it.

`HEALTH_TICK` **is the door that used to be silent** — it now shares the same reconcile trigger `ARBITRATE`'s disconnect edge does, and drains the queue on every tick unconditionally.

### Changelog


| Date    | Gap                                                                                                                                                                                                                                                                                    | Fix                                                                                                                                                                                                                                                          | Nodes/edges affected                                                                   |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| 7/16/26 | `buildJob` silently dropped requests with no matching printer — no job, no log, no retry                                                                                                                                                                                               | Always creates a job (`targetPrinterId: null`), lazy-resolved later                                                                                                                                                                                          | `REQ` → `MATCH` → `UNRESOLVED` path didn't exist before                                |
| 7/16/26 | Retry only happened if some *other* job failed afterward; manual reconnect didn't resume anything                                                                                                                                                                                      | Drain triggers on connect/discover + continuous backoff-driven reconcile while any job is unresolved                                                                                                                                                         | `DRAIN` node                                                                           |
| 7/16/26 | 3-attempt cap didn't map onto "keep trying whenever a printer reconnects"                                                                                                                                                                                                              | Flat 30-minute expiry                                                                                                                                                                                                                                        | `EXPIRE` node                                                                          |
| 7/16/26 | Every failure path was console-only or silent                                                                                                                                                                                                                                          | `print_failed` event now fires on every terminal path + the early unresolved case                                                                                                                                                                            | `warn`/`error` edge labels                                                             |
| 7/16/26 | Captured tmpfiles and completed/failed jobs accumulated forever                                                                                                                                                                                                                        | Both deleted at terminal state                                                                                                                                                                                                                               | `CLEANUP` node                                                                         |
| 7/16/26 | Every failure kind unconditionally marked the target printer disconnected and triggered reconcile — even capture/expiry, which never touch the printer at all, and even print/action failures caused by something other than disconnection (paper jam, cover open)                     | Split into `complete()` (job status/log/cleanup only) + `handlePrinterFailure()` (called only by call sites that contacted hardware; asks a live `getDeviceStatus()` before declaring disconnection)                                                         | `ARBITRATE`/`DISCONNECT`/`LEAVE` nodes replace the old unconditional `DISCONNECT` edge |
| 7/16/26 | Epson's and Star's health checks only checked "did the SDK call throw," never inspecting the actual status content                                                                                                                                                                     | Both `onGetDeviceStatus()` implementations now inspect the real status fields and throw on a genuine problem                                                                                                                                                 | Feeds `ARBITRATE` and the health heartbeat                                             |
| 7/16/26 | `notifyStepUpdate`'s `"print"` step was dead code — never called by anything real                                                                                                                                                                                                      | Removed; `notifyStepUpdate` now only accepts `"capture"`                                                                                                                                                                                                     | n/a — was never a reachable path                                                       |
| 7/16/26 | `posHealthChecks.ts`'s heartbeat could mark a printer disconnected without ever starting the reconcile loop                                                                                                                                                                            | Heartbeat now calls the same reconcile trigger `handlePrinterFailure` does                                                                                                                                                                                   | `HEALTH_TICK` → `DISCONNECT` edge added                                                |
| 7/16/26 | `complete()` deleted a `"failed"` job immediately, identical to `"completed"` — the `retryFailedJobs()` function meant to retry it could never find it. No failure of any kind was ever actually retried                                                                               | `"failed"` jobs are no longer deleted — only `"completed"` and genuinely-expired jobs are. `retryFailedJobs()` deleted as dead weight                                                                                                                        | `RETRYABLE` node replaces the old direct edge into `TERMINAL`/`CLEANUP`                |
| 7/16/26 | Once retryable, a failed job's own `complete()` cascade would immediately re-select and re-attempt itself — a persistently broken printer would retry hundreds of times in rapid succession                                                                                            | `processNext()` takes an `excludeJobId` so a job's own failure doesn't re-enter itself in the same tick                                                                                                                                                      | n/a — internal to the `RETRYABLE` → `DRAIN` loop                                       |
| 7/16/26 | A job stayed bound to whichever printer it was first assigned to forever, even if a second, equally-eligible printer was healthy                                                                                                                                                       | `processNext()` re-runs `matchPrinters()` for any job whose target isn't connected and re-points it at whichever printer matches now                                                                                                                         | `DRAIN → RESOLVED` edge now allows a different printer than originally assigned        |
| 7/16/26 | `OrderInfoModal`'s "Kitchen" button and `BottomNavbar`'s post-edit reprint were wired to `autoPrintOrder()` — a manual-only-print printer would silently never receive them                                                                                                            | Added `printKitchenTicket()` (manual); both call sites use it. `autoPrintOrder` is reserved for the real unattended listener                                                                                                                                 | n/a — a call-site bug in the existing auto/manual filter                               |
| 7/16/26 | No timeout on `printer.print()`/`openCashRegister()` — a hang never reached `complete()`, leaving `isProcessing` stuck `true` forever and stalling the expiry sweep for **every** other queued job, not just the hung one                                                              | Generalized the existing capture-timeout mechanism (`scheduleJobTimeout`) to guard print and action calls too (30s)                                                                                                                                          | `PRINT_TIMEOUT` / `ACTION_TIMEOUT` nodes added                                         |
| 7/16/26 | The category-filter-zeroes-the-order branch in `buildJob` dropped the request with **zero logging** — stealthier than the already-fixed no-printer-matched case, and the exact class of bug this doc exists to eliminate                                                               | Logs `print_failed` (`reason: no_matching_category_items`) same as the no-printer-matched path                                                                                                                                                               | n/a — same `UNRESOLVED`-adjacent path, now logged                                      |
| 7/16/26 | A job resolved via lazy retarget (not at `buildJob` time) never had the winning printer's category filter re-applied — could print a full unfiltered order to a category-restricted printer                                                                                            | `processNext()`'s retarget loop walks each matching candidate, skips one whose filter would drop the whole order, and re-filters `job.data.order.items` before assigning                                                                                     | `DRAIN → RESOLVED` edge now re-applies category filtering                              |
| 7/16/26 | `enqueue()`'s duplicate-request dedupe didn't count `"failed"` as active — a retryable failed job plus a manual reprint of the same order could both eventually print                                                                                                                  | Added `"failed"` to the dedupe's active-status set                                                                                                                                                                                                           | n/a — enqueue-time guard, not a queue-state node                                       |
| 7/16/26 | `Printer.ts`'s flat 150ms post-close delay was a blind guess with no vendor-specified minimum, defending against a race the Star SDK itself documents (`StarIO10InUseError`) but never quantifies — the leading suspect for single jobs randomly failing in an otherwise-healthy batch | Added `openWithRetry()`: catches `StarIO10InUseError` specifically and retries `open()` with backoff (100/300/600ms) — a real vendor signal, additive to the existing delay (kept rather than removed, since removing it can't be verified without hardware) | n/a — inside `withPrinter()`, upstream of `PRINTING`/`RESOLVED`                        |


## Operating philosophy

- **A print request is a commitment, not a best-effort attempt.** If it can't print now, it queues and keeps trying until it succeeds or genuinely goes stale.
- `null` **means "checked, and there was none" — never "didn't bother to check."**
- **One event,** `reason` **differentiates.** Extend `device.print_failed` before forking a new event name.
- **Reuse the matching/routing logic, don't re-derive it.** `matchPrinters()` is the single definition of "which printer(s) can serve this request."
- **The events log is the durable record; in-memory state is not.** `PrinterStore.jobs` is working memory, not history.
- **This file carries a** `do NOT change anything in this file unless you can test with a printer` **warning** (`PrinterStore.ts`) — still true. Everything here, including this session's fixes, was built and verified with mocked hardware (SDKs stubbed at the module boundary). Real-hardware validation on an actual tablet, through an actual shift, has not happened.


## Active investigation: queue drains slowly under multi-order load (unresolved)

**Delete this section once resolved** — fold the outcome into the Changelog table above and the mermaid diagram if it changes a node/edge. This section is scratch space for an in-progress diagnosis, not permanent doc.

**Symptom (reported 7/16/26):** queuing several print jobs back-to-back (e.g. 5 orders in a row) causes each to log repeated `device.print_failed` events with `reason: "Receipt capture timed out"` before eventually succeeding via the existing retry logic. The queue drains correctly (nothing is lost) but slowly — minutes for 5 orders instead of seconds.

**Confirmed, not the cause:** the queue/retry state machine itself (`queue.test.ts`, 20 tests) is correct — serial processing, retry-without-loss, no false printer-disconnect. The bug is upstream of the queue, in how long the actual receipt capture takes before `CAPTURE_TIMEOUT_MS` (15s, `queue.ts`) fires.

**Leading hypothesis, unconfirmed:** `PosHiddenPrintSurfaces.tsx` defers the real `captureRef()` call behind `InteractionManager.runAfterInteractions()`. If some RN interaction handle is held open elsewhere in the app when several prints queue up, capture never even starts in time. Caveat: an Explore agent audited every current producer of a leaked interaction handle in this app's real dependency chain (native-stack navigation, reanimated, gesture-handler, `PlatformPressable`) and found **none active on Android** — native-stack transitions bypass `InteractionManager` entirely, and the one path that does touch it is a no-op on Android due to ripple. So this hypothesis has no confirmed code-level mechanism yet — it's plausible, not diagnosed. The other three untested hypotheses, in case InteractionManager is ruled out: layout never settling (content re-flow resets the capture-ready flags repeatedly), JS thread contention from surrounding UI updates, or native `captureRef()` itself being slow on-device.

**Instrumentation already shipped** (this is the part a future agent should read, not re-derive):

- `packages/zorgo/universal/schemas.ts` — `PrintTimingsSchema` / `PrintTimings` type: `{ settle_ms, interaction_wait_ms, capture_ms, print_ms }`, all nullable, single source of truth for the shape.
- `packages/zorgo/universal/log/events/device.ts` — `print_failed` now carries `timings`. New `print_succeeded` (info severity) mirrors it — fires from `queue.ts`'s `complete()` only once `printer.print()` itself reports success (not merely capture success), so it represents an SDK-confirmed print, not just an attempt.
- `packages/zorgo/universal/interfaces.ts` — `PrintJob.timings: PrintTimings`, initialized to all-null at job creation (`PrintTimingsSchema.parse({})` in `queue.ts`'s `buildJob()`), so it's always present, never a fallback.
- `apps/zorgo_pos/app/components/mount/PosHiddenPrintSurfaces.tsx` — measures `settle_ms` (layout settle wait), `interaction_wait_ms` (time inside `InteractionManager.runAfterInteractions`), `capture_ms` (the `captureRef()` call itself) at real checkpoints, threaded through `notifyStepUpdate`'s new `timings` param.
- Same file — a 10s watchdog (`INTERACTION_STALL_MS`, comfortably inside the 15s hard timeout) that self-fails the job with a specific reason (`"Receipt capture stalled: still waiting on InteractionManager after 10000ms"`) if `InteractionManager` hasn't cleared by then, instead of waiting for the queue's generic "timed out" message.
- `queue.ts`'s `printCapturedJob` — times the actual `printer.print()` call, recorded as `print_ms` on both success and failure.

**What this instrumentation can and can't tell you:** every `print_failed`/`print_succeeded` event now carries a full stage breakdown, on every attempt, not just failures. This lets you compare a slow-but-eventually-successful retry against a normal fast one and see exactly where the milliseconds went — but it's still a production-only signal. It was validated by re-running `queue.test.ts` (unaffected, 20/20 pass) and by `tsc --noEmit` on both `packages/zorgo` and `apps/zorgo_pos` (no new errors) — **not** by an automated repro of the actual timing bug. No RN component-render test exists for `PosHiddenPrintSurfaces.tsx` (would require adding `react-test-renderer`/`@testing-library/react-native`, deliberately not done this pass since production diagnostics were judged the faster path to truth).

**What a future agent should do:**

1. Ask the user for the next batch of `device.print_failed` / `device.print_succeeded` events from a real multi-order-queue occurrence (dev portal event logs, not raw device logs — the user doesn't have device log access).
2. Read the `reason` and `timings` fields:
  - `reason` names InteractionManager (`"still waiting on InteractionManager..."`) and `interaction_wait_ms` is large while `settle_ms`/`capture_ms` are small/null → the hypothesis is confirmed. Implied fix: `PosHiddenPrintSurfaces.tsx`'s capture surface is off-screen/invisible (`left: 2000, bottom: 2000`) and gains nothing perceptible from waiting on unrelated app animations/gestures — remove the `InteractionManager.runAfterInteractions` wrapper (and the now-unnecessary watchdog, since the failure mode it guards against no longer exists) so capture proceeds directly off the settle timer + double `requestAnimationFrame`.
  - `settle_ms` is unexpectedly large → layout isn't settling; look at whether `Receipt`/`DrawerReport`/`MonthlyReport` re-flow (async image/font load, long item lists) is resetting `onInnerLayout`'s guard repeatedly.
  - `capture_ms` itself is large (interaction/settle both small) → native `captureRef()` is genuinely slow on-device; that's a different, likely harder, problem (batching, image size, device performance).
  - `print_ms` is large and everything else is small → the bug isn't in capture at all, it's in the printer SDK call itself; re-scope the investigation to `Printer.ts`.
3. Implement whichever fix the evidence actually points to — don't implement the InteractionManager removal preemptively without the confirming data, per the user's explicit ask to know "beyond a shadow of a doubt" before touching production behavior.
4. Once fixed and confirmed (a follow-up batch of events showing normal timings under the same multi-order load), delete this section and add one Changelog row above, dated, describing the real root cause and fix.