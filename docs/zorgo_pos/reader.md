# Card Reader

How the POS and kiosk connect to, keep, and pay with a Stripe Terminal reader.

| | |
| --- | --- |
| Store | `packages/zorgo/native/store/StripeStore.ts` |
| Provider | `packages/zorgo/native/utils/stripeContext.tsx` |
| Health check | `packages/zorgo/native/utils/posHealthChecks.ts` |
| Events | `packages/zorgo/universal/log/events/device.ts` |
| Tests | `packages/zorgo/native/store/StripeStore.test.ts` |
| SDK | `@stripe/stripe-terminal-react-native@0.0.1-beta.32` |

## Hardware

An Android tablet in a dock with a **Stripe M2 attached over USB**. The reader is physically
connected and powered; the operator is never expected to think about its connection state.

USB is the only discovery method on Android. A Bluetooth scan near a docked M2 can knock it off
its USB connection ([stripe-terminal-android#451](https://github.com/stripe/stripe-terminal-android/issues/451)),
and the BLE path's permission and location-services prompts are false for this hardware. iOS uses
`bluetoothScan`, having no USB option.

## State: one writer, no reconciliation

`StripeTerminalProvider` already maintains `connectedReader` and `discoveredReaders`, and updates
them itself on connect, disconnect, reconnect, and on `initialize()` — which returns a reader the
native SDK was still holding across a JS restart. `useStripeTerminal()` exposes both reactively.

Everything outside React (the recovery loop, `posHealthChecks`, payment) reads the store, so the
store must hold those values — but a **single effect in `stripeContext.tsx` is the only thing that
writes them**, copying the SDK's state in one direction:

```tsx
useEffect(() => {
  useStripeStore.setState({
    connectedReader: terminal?.connectedReader ?? null,
    readers: terminal?.discoveredReaders ?? [],
  });
}, [terminal?.connectedReader, terminal?.discoveredReaders]);
```

This is a mirror, not a reconciler, and the distinction is the whole design. With one writer the
two copies cannot disagree, so there is nothing to arbitrate. Do not add a second writer — not in
a store action, not in an SDK callback, not in a health check.

In particular, **do not use `getConnectedReader()` to decide connection state.** It is an
imperative native round-trip that keeps reporting a reader for some time after a USB detach.
Every serious bug this subsystem has had came from treating that call as truth and then building
machinery to reconcile it against the SDK's own state.

## The recovery loop

The loop runs **only while disconnected**: discover, connect, backing off 5s → 60s. **Only the
delay is capped; the number of attempts is not.** While connected it idles with no timer at all —
the SDK reports the drop, the mirror clears the store, and `onDidDisconnect` restarts the loop.

A disconnect **restarts** the loop rather than merely scheduling it: the backoff resets to 5s and
any pending timer is cleared, so the first retry is ~5s rather than whatever was already queued.

`runRecovery` has exactly one exit that does not reschedule — `activeTerminal` being null, which
only happens after `cleanup()`. A terminal that exists but reports uninitialized reschedules; it
is a transient startup condition, and returning there would end the loop for the life of the app.

Each pass schedules the next, so the loop is self-sustaining from a single entry point.
`initialize()` starts it by arming the loop rather than running a pass inline: `initialize()` can
hand back a connection the native SDK held across a JS restart, and that reaches the store through
the mirror on React's next render. Discovering before then makes the SDK reject with
`You must disconnect from reader before discovering readers`.

The loop is single-flight: `scheduleRecovery()` is safe to call from anywhere, repeatedly, and
will not stack timers. It is the only retry mechanism in the subsystem.

Two conditions suspend it:

- **A payment in flight** (`isCollecting`) — the reader is busy and in use by definition, so the
  pass skips entirely rather than competing for it.
- **A deliberate disconnect** — `disconnectRequested` and `rebootRequested` do not trigger
  recovery, and the settings-page disconnect stops the loop, so the app does not immediately
  reconnect a reader the operator just detached.

## Other state

`connectionStatus` mirrors `Reader.ConnectionStatus` verbatim (`connected | connecting |
notConnected | discovering | reconnecting`) for display only — no logic branches on it.

`isDiscovering` is the only derived flag, read by the two reader settings pages.

Only `lastConnectedReaderSerial` is persisted (AsyncStorage, via `partialize`). A JS reload keeps
the native connection alive, so the mirror picks it straight back up; a full app kill does not, and
Stripe's SDK does not reconnect on launch, so the serial is what lets boot prefer the reader this
device was last on.

## Discovery and connection

**Discovery is a stream, not a request.** `terminal.discoverReaders()` resolves when the *scan
ends* — by timeout, cancel or error — and readers found along the way arrive separately, through
`discoveredReaders`. So the promise is never how we learn a reader exists; on USB it settles with
`Usb discovery timed out` even on a successful scan. Treating that as a failure is what made the
app list a reader it would never connect to.

`discoverReaders` therefore only starts and ends the scan. Connecting is `autoConnect`, called by
the mirror whenever the SDK's reader state changes — the same effect, the same single direction.

The SDK's own `timeout` parameter ends the scan reliably: **4s on USB**, 10s on BLE. USB
enumerates instantly when the reader is attached, so the window only ever fully elapses when
nothing is there, and every second of it is latency on each recovery cycle.

Target selection (`autoConnect`):

1. The reader matching `lastConnectedReaderSerial`, if present.
2. Otherwise the only reader found.
3. Several readers and none last-used is genuinely ambiguous — it waits for a human on the
   settings page.

`connectToReader` passes **`autoReconnectOnUnexpectedDisconnect: false`**. The SDK's own
auto-reconnect spends a fixed **60 seconds** retrying before it will report the disconnect, and
holds the reader throughout — so the store keeps reporting a connected reader for a full minute
after the cable is out, and our loop cannot start. That window is built for Bluetooth readers
drifting out of range; a docked M2 that drops has been unplugged, and our loop covers the same
ground ~5s after the drop. Ours is the only reconnect mechanism; `onDidStartReaderReconnect`,
`onDidSucceedReaderReconnect` and `onDidFailReaderReconnect` are not wired, because with the
feature off there is no reconnect sequence to observe.

A required reader software update installs on connect; the reader is unusable until it completes.
An optional update reported while connected is installed unless a payment is in flight, in which
case it waits for the next connect.

## Payment

`collectPaymentForOrder(terminal, orderId, tipAmount?, preCreatedClientSecret?)` is the single
payment entry point: retrieve intent → collect method → confirm. It is re-entrancy guarded by
`isCollecting` and times out collection at 30s.

The two apps reach it differently. The POS arrives with an order that already exists and passes
its `orderId` and `clientSecret`. The kiosk arrives with an unsaved cart, so it creates the order
first via `OrderStore.createPosOrder(undefined, ORDER_STORE_CONSTANTS.KIOSK_METHOD_ID)` — which
writes the id back to `CartStore`, making a retry reuse the row instead of duplicating it — and
then calls the same function.

Failures are recorded through `recordPaymentFailure`, which emits `payment.failed` and POSTs the
detail to `/pos-payment-failures`.

## Events

The events log is the durable record. Everything the subsystem knows goes through
`universal/log`; there is no local log buffer.

| Event | Severity | When |
| --- | --- | --- |
| `device.reader_connected` | info | A connection is established. Without this a quiet events table is ambiguous between "recovery succeeded" and "recovery never ran" |
| `device.reader_disconnected` | warn | SDK reports a disconnect (`reason` is the real `DisconnectReason`, e.g. `usbDisconnected`) |
| `device.reader_connect_failed` | error | Any failure to obtain a connection — see reasons below |
| `payment.failed` | error | Any payment failure, with `phase` naming the step |

`reader_connect_failed` reasons: `no_readers_discovered`, `connect_failed`,
`connect_returned_empty`, `connect_threw`, `no_stripe_location_id`.

A discovery timeout is **not** a failure and emits nothing — it is how every USB scan ends (see
above). `no_readers_discovered` fires only when a scan ended empty *and* nothing is being
connected to: `connectToReader` cancels the scan, and `cancelDiscovering()` empties
`discoveredReaders` as a side effect, so an empty list mid-connect means the opposite of what it
looks like.

The health registry also emits `device.check_recovered` for `reader_connected` when the check
flips back. `device.reader_connected` is the authoritative success record.

## Health

`posHealthChecks.collectPosHealth()` reports `reader_connected` straight from the mirrored
`connectedReader`. That *is* the SDK's answer, so unlike `checkPrinterConnected()` beside it there
is no separate hardware query that could go stale against it. The heartbeat runs
every 10 minutes (`Mount.tsx`) and is a *reporting* signal; recovery is driven by the loop, not by
the heartbeat.

## Failure path map

Maintained artifact, not a snapshot — when a new silent-failure path is found, add the node/edge
rather than filing a prose bug report.

```mermaid
flowchart TD
    BOOT(["App start / location change"]) --> INIT["initialize()<br/>arms the loop"]
    INIT --> LOOP{{"recovery pass"}}

    LOOP -- "isCollecting" --> SKIP["skipped — payment owns the reader"]
    SKIP --> SCHED

    LOOP --> HAS{"store has a reader?<br/>(mirrored from the SDK)"}

    HAS -- yes --> HEALTHY(["connected — loop idles, no timer"])
    HAS -- no --> DISCOVER["start scan: discoverReaders<br/>usb (Android) / bluetoothScan (iOS)"]

    DISCOVER -- "readers appear mid-scan" --> MIRROR
    MIRROR{{"stripeContext mirror<br/>SDK state → store"}} -.-> HAS
    MIRROR --> AUTO{"autoConnect:<br/>a target to connect to?"}

    DISCOVER -- "scan ended, nothing found" --> D_NONE(("warn: reader_connect_failed<br/>reason=no_readers_discovered"))
    AUTO -- "last-used serial, or the only one" --> CONNECT["connectReader<br/>autoReconnectOnUnexpectedDisconnect"]
    AUTO -- "several, none last-used" --> AMBIG["waits for a human<br/>— settings page"]

    CONNECT -- "error / empty / throws" --> C_FAIL(("error: reader_connect_failed<br/>reason=connect_*"))
    CONNECT -- "no stripe_location_id" --> C_LOC(("error: reader_connect_failed<br/>reason=no_stripe_location_id"))
    CONNECT -- "success" --> HEALTHY

    D_NONE & C_FAIL & C_LOC --> SCHED{{"scheduleRecovery<br/>5s → 60s, delay capped, attempts not"}}
    SCHED -.-> LOOP

    HEALTHY --> SDK_DISC{"SDK reports disconnect<br/>(clears its own state → mirror)"}
    SDK_DISC -- "disconnectRequested / rebootRequested" --> QUIET["loop left alone<br/>— operator asked for this"]
    SDK_DISC -- "usbDisconnected / poweredOff / etc" --> LOGGED["warn: reader_disconnected<br/>reason=&lt;SDK DisconnectReason&gt;"]
    LOGGED --> SCHED

    HEALTHY --> AUTO{{"SDK auto-reconnect"}}
    AUTO -- "onDidSucceedReaderReconnect" --> HEALTHY
    AUTO -- "onDidFailReaderReconnect" --> A_FAIL(("error: reader_connect_failed<br/>reason=sdk_auto_reconnect_failed"))
    A_FAIL --> SCHED
```

## Operating philosophy

- **A docked reader is a commitment, not a best-effort attempt.** If it isn't connected now, the
  loop keeps trying until it is. There is no attempt count and no give-up state.
- **The SDK is the source of truth about the connection.** Our copy is a cache, and a cache that
  disagrees gets overwritten — in both directions.
- **Disconnection is confirmed, never assumed.** An error is not a disconnect. Ask the hardware.
- **One event,** `reason` **differentiates.** Extend `device.reader_connect_failed` before forking
  a new event name.
- **The events log is the durable record; in-memory state is not.** A private diagnostics buffer
  is not a smaller version of logging — it is a competing one that loses every time.
- **A reader problem that requires a tap is a bug, not a UX flow.** The settings page exists for
  deliberate operator action, never as the mechanism by which recovery happens.
- **`stripeContext.tsx` is a wire, not a brain.** It owns the `useStripeTerminal` instance and
  forwards SDK callbacks. Timers, retries, and policy belong in the store.

## Testing status

`StripeStore.test.ts` — 11 tests against a stateful fake terminal (`connectReader` actually
attaches, so a later `getConnectedReader` reports it, matching the real SDK contract). Covers:
unbounded retry; backoff capped at 60s; idle-not-poll while connected; a connection the SDK was
already holding at boot is taken without discovering; unplug → replug → automatic reconnect; a
stale `getConnectedReader()` cannot resurrect a disconnected reader;
payment-in-flight suspension; single-flight under repeated triggers; deliberate vs. unexpected
disconnect.

**Not validated on real hardware.** Everything above was built and verified with the SDK stubbed
at the module boundary. The checks only a docked tablet can settle:

1. Boot with reader docked connects with no operator prompt.
2. Unplug mid-shift produces `reader_disconnected` with a real `DisconnectReason`.
3. Left unplugged 5+ minutes, recovery is still retrying at the 60s backoff cap.
4. Replug reconnects within 60s with no operator action.
5. Unplug *during* a payment fails cleanly via `payment.failed`, and the reader recovers after.

The SDK is a native dependency — changing its version requires rebuilding the POS **and** kiosk
Android apps, not a JS reload. Both share `@zorgo` and cannot run different versions.

## Changelog

| Date | Change |
| --- | --- |
| 8/12/26 | Hardware round 4: connecting moved out of `discoverReaders` and into `autoConnect`, driven by the mirror. `discoverReaders()` resolves when the scan *ends*, not when a reader is found, so the old code read its `Usb discovery timed out` result as a failure and returned — leaving the reader listed on screen but never connected, retrying once per backoff cap. Discovery no longer writes `readers` (the mirror owns it) and no longer logs a timeout as `discover_failed`; `no_readers_discovered` now fires only when the scan genuinely found nothing. `initialize()` arms the loop instead of running a pass inline, so a connection held across a JS restart is mirrored before anything tries to discover. |
| 8/12/26 | Hardware round 3: reader state is now **mirrored** from the SDK's own `connectedReader`/`discoveredReaders` by a single effect in `stripeContext`, instead of being reconciled against `getConnectedReader()`. `verifyReaderConnected`, the healthy poll, adoption and the `connectionStatus` tiebreak are all deleted — with one writer the copies cannot disagree. This also fixed a reader connected before an app restart never being picked up: the SDK holds the native connection across a JS reload and refuses discovery while it does (`You must disconnect from reader before discovering readers`). |
| 8/12/26 | Hardware round 2: `verifyReaderConnected` no longer adopts a reader from `getConnectedReader()` — the SDK keeps returning a detached USB reader, which marked the store healthy and suppressed discovery so a replug never recovered; `connectionStatus` added as tiebreak; healthy poll 60s → 15s (it is also what makes the SDK notice a detach); discovery wedge guard removed (the SDK's own timeout is reliable); five recovery-timer helpers collapsed to three. |
| 8/12/26 | Hardware round 1: `runRecovery` no longer exits without rescheduling when the terminal reports uninitialized (ended the loop at boot); a cancelled discovery no longer falls through to auto-connect (raced the operator's own connect, producing the SDK's "You must disconnect from reader before starting a new connection"); `connectToReader` is re-entrancy guarded; a disconnect resets backoff and preempts the pending healthy poll; USB discovery timeout 10s → 4s; added `device.reader_connected`. |
| 8/12/26 | Subsystem rewritten: SDK beta.28 → beta.32; unbounded single recovery loop replacing a 10-attempt cap and a competing 15s interval; USB-only on Android; live hardware health query; all failure paths wired to `device.*` events, replacing an in-memory diagnostics buffer; payment collapsed to one flow with the kiosk migrated onto it. Store 2,486 → 729 lines. |
