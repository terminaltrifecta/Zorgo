import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The Stripe SDK is a native boundary; only ErrorCode is read as a value.
vi.mock("@stripe/stripe-terminal-react-native", () => ({
	ErrorCode: { CANCELED: "CANCELED" },
}));

// universal/log POSTs to a real backend — fake it so we can assert on emitted events.
vi.mock("../../universal/log", () => ({
	log: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
	device: {
		reader_connected: "device.reader_connected",
		reader_disconnected: "device.reader_disconnected",
		reader_connect_failed: "device.reader_connect_failed",
	},
	payment: { failed: "payment.failed" },
}));

vi.mock("../../universal/store/LocationStore", () => ({
	default: {
		getState: () => ({
			selectedLocation: { location_id: 1, stripe_location_id: "tml_test" },
		}),
	},
}));

vi.mock("../utils/supabase", () => ({ supabase: { auth: { getSession: vi.fn() } } }));
vi.mock("../../universal/utils/api", () => ({ apiFetch: vi.fn() }));

const BASE_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 60_000;

const READER = { serialNumber: "STRIPE-M2-001", deviceType: "stripeM2" } as never;

/**
 * Models StripeTerminalProvider: the SDK owns `connectedReader` / `discoveredReaders` and
 * updates them itself on connect, disconnect and reconnect. `sync` stands in for the mirror
 * effect in stripeContext, which is the only thing allowed to write those into the store.
 *
 * `present` is whether the reader is physically plugged in. `staleReader` makes
 * getConnectedReader() lie the way the real SDK does for a while after a USB detach.
 */
function makeTerminal(opts: { present?: boolean; preConnected?: boolean } = {}) {
	const state = {
		present: opts.present ?? false,
		connected: (opts.preConnected ? READER : null) as unknown,
		staleReader: null as unknown,
		discovered: [] as unknown[],
	};
	let sync: (() => void) | undefined;
	let emitStatus: ((status: string) => void) | undefined;
	let notReadyCalls = 0;

	const terminal = {
		getIsInitialized: () => (notReadyCalls-- > 0 ? false : true),
		initialize: vi.fn().mockResolvedValue({}),
		cancelDiscovering: vi.fn().mockResolvedValue({}),
		// Resolves when the *scan* ends, not when a reader is found: readers are pushed out
		// through discoveredReaders mid-scan, and the promise then settles with a timeout.
		// Treating that timeout as a failure is what stopped us ever connecting.
		discoverReaders: vi.fn(async () => {
			if (state.present) {
				state.discovered = [READER];
				sync?.();
			}
			return { error: { code: "TIMEOUT", message: "Usb discovery timed out" } };
		}),
		connectReader: vi.fn(async () => {
			if (!state.present) return { reader: null, error: { message: "not found" } };
			state.connected = READER;
			emitStatus?.("connected");
			sync?.();
			return { reader: READER, error: undefined };
		}),
		// Deliberately allowed to disagree with `state.connected` — the SDK does.
		getConnectedReader: vi.fn(async () => state.staleReader ?? state.connected),
		disconnectReader: vi.fn(async () => {
			state.connected = null;
			emitStatus?.("notConnected");
			sync?.();
			return {};
		}),
	} as Record<string, unknown> & {
		discoverReaders: ReturnType<typeof vi.fn>;
		connectReader: ReturnType<typeof vi.fn>;
	};

	return {
		terminal,
		state,
		wireSync: (fn: () => void) => {
			sync = fn;
		},
		wireStatus: (fn: (status: string) => void) => {
			emitStatus = fn;
		},
		sdkConnectedReader: () => state.connected,
		/** Physical removal, as the SDK sees it: its own state clears. */
		unplug: () => {
			state.present = false;
			state.connected = null;
			sync?.();
		},
		plugIn: () => {
			state.present = true;
		},
		/** getConnectedReader() keeps reporting a reader the SDK no longer has. */
		lieAboutConnection: () => {
			state.staleReader = READER;
		},
		uninitializedFor: (n: number) => {
			notReadyCalls = n;
		},
		discoveryCalls: () => terminal.discoverReaders.mock.calls.length,
	};
}

// Module-level recovery state (timer, backoff, in-flight flag) lives in StripeStore's module
// scope, so each test needs a fresh module instance.
async function freshStore() {
	vi.resetModules();
	return await import("./StripeStore");
}

async function boot(
	opts: { present?: boolean; preConnected?: boolean; uninitializedFor?: number } = {},
) {
	const mod = await freshStore();
	const fake = makeTerminal(opts);

	// stripeContext's mirror: SDK state → store, one direction, then autoConnect.
	fake.wireSync(() => {
		mod.default.setState({
			connectedReader: (fake.sdkConnectedReader() ?? null) as never,
			readers: (fake.state.discovered ?? []) as never,
		});
		mod.default.getState().autoConnect(fake.terminal as never);
	});
	fake.wireStatus((status) =>
		mod.default.getState().onChangeConnectionStatus(status as never),
	);

	if (opts.uninitializedFor) fake.uninitializedFor(opts.uninitializedFor);
	// The mirror runs on mount, before initialize.
	mod.default.setState({
		connectedReader: (fake.sdkConnectedReader() ?? null) as never,
	});

	await mod.default.getState().initialize(fake.terminal as never);
	return { ...mod, ...fake, store: mod.default };
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	vi.clearAllMocks();
});

describe("reader recovery loop", () => {
	it("never gives up — still retrying long past the old 10-attempt limit", async () => {
		const { discoveryCalls } = await boot({ present: false });

		for (let i = 0; i < 30; i++) await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);

		const soFar = discoveryCalls();
		expect(soFar).toBeGreaterThan(10);

		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		expect(discoveryCalls()).toBeGreaterThan(soFar);
	});

	it("backs off exponentially and caps the delay at 60s", async () => {
		const { discoveryCalls } = await boot({ present: false });
		const afterBoot = discoveryCalls();

		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS - 1);
		expect(discoveryCalls()).toBe(afterBoot);

		await vi.advanceTimersByTimeAsync(1);
		expect(discoveryCalls()).toBe(afterBoot + 1);

		for (let i = 0; i < 10; i++) await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		const atCeiling = discoveryCalls();
		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		expect(discoveryCalls()).toBe(atCeiling + 1);
	});

	it("connects on boot, then idles instead of polling", async () => {
		const { store, discoveryCalls } = await boot({ present: true });

		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);
		expect(store.getState().connectedReader).toEqual(READER);

		const afterConnect = discoveryCalls();
		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS * 5);
		expect(discoveryCalls()).toBe(afterConnect);
	});

	it("takes a connection the SDK was already holding, without discovering", async () => {
		// The native connection outlives a JS restart, and the SDK refuses discovery while it
		// holds one ("You must disconnect from reader before discovering readers").
		const { store, discoveryCalls } = await boot({ present: true, preConnected: true });

		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		expect(store.getState().connectedReader).toEqual(READER);
		expect(discoveryCalls()).toBe(0);
	});

	it("recovers on its own when an unplugged reader comes back", async () => {
		const { store, unplug, plugIn } = await boot({ present: true });
		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);
		expect(store.getState().connectedReader).toEqual(READER);

		unplug();
		store.getState().onDidDisconnect("usbDisconnected");
		expect(store.getState().connectedReader).toBeNull();

		for (let i = 0; i < 15; i++) await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		expect(store.getState().connectedReader).toBeNull();

		plugIn();
		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		expect(store.getState().connectedReader).toEqual(READER);
	});

	it("a stale getConnectedReader() cannot resurrect a disconnected reader", async () => {
		// This is the bug that made a replug never recover: the store took its answer from
		// getConnectedReader(), which keeps reporting a detached reader, so the loop believed
		// it was connected and never discovered. Only the SDK's own state may write the store.
		const { store, unplug, plugIn, lieAboutConnection } = await boot({ present: true });
		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);

		unplug();
		lieAboutConnection();
		store.getState().onDidDisconnect("usbDisconnected");
		expect(store.getState().connectedReader).toBeNull();

		plugIn();
		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		expect(store.getState().connectedReader).toEqual(READER);
	});

	it("does not interrupt a payment in flight", async () => {
		const { store, discoveryCalls } = await boot({ present: false });
		store.setState({ isCollecting: true });

		const before = discoveryCalls();
		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS * 3);

		expect(discoveryCalls()).toBe(before);
	});

	it("still converges when the terminal reports uninitialized on the first passes", async () => {
		const { store, discoveryCalls } = await boot({
			present: true,
			uninitializedFor: 3,
		});

		expect(discoveryCalls()).toBe(0);

		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
		expect(store.getState().connectedReader).toEqual(READER);
	});

	it("a cancelled discovery does not auto-connect", async () => {
		const { store, terminal } = await boot({ present: true });
		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);
		store.setState({ connectedReader: null, isConnecting: false });
		(terminal.connectReader as ReturnType<typeof vi.fn>).mockClear();

		terminal.discoverReaders.mockImplementationOnce(async () => ({
			error: { code: "CANCELED", message: "canceled" },
		}));

		await store.getState().discoverReaders(terminal as never);

		expect(terminal.connectReader).not.toHaveBeenCalled();
	});

	it("a disconnect retries within the base backoff, not some longer window", async () => {
		const { store, discoveryCalls, unplug } = await boot({ present: true });
		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);
		const before = discoveryCalls();

		unplug();
		store.getState().onDidDisconnect("usbDisconnected");

		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS + 1_000);
		expect(discoveryCalls()).toBeGreaterThan(before);
	});

	it("single-flights: repeated scheduleRecovery calls do not stack up timers", async () => {
		const { scheduleRecovery, discoveryCalls } = await boot({ present: false });
		const before = discoveryCalls();

		for (let i = 0; i < 20; i++) scheduleRecovery();

		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);
		expect(discoveryCalls()).toBe(before + 1);
	});
});

describe("disconnect handling", () => {
	it("starts recovery for an unexpected disconnect", async () => {
		const { store, discoveryCalls, unplug } = await boot({ present: true });
		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);

		const before = discoveryCalls();
		unplug();
		store.getState().onDidDisconnect("usbDisconnected");
		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);

		expect(discoveryCalls()).toBeGreaterThan(before);
	});

	it("does not fight the operator when they disconnect deliberately", async () => {
		const { store, terminal } = await boot({ present: false });
		store.getState().cleanup();

		terminal.discoverReaders.mockClear();
		store.getState().onDidDisconnect("disconnectRequested");
		await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS * 3);

		expect(terminal.discoverReaders).not.toHaveBeenCalled();
	});

	it("does not ask the SDK to reconnect on our behalf", async () => {
		// autoReconnect costs a fixed 60s window in which the SDK holds a reader whose cable
		// is out and the store still reports connected. Our loop covers the same ground in ~5s.
		const { store, terminal } = await boot({ present: true });
		await vi.advanceTimersByTimeAsync(BASE_BACKOFF_MS);

		expect(terminal.connectReader).toHaveBeenCalledWith(
			expect.objectContaining({ autoReconnectOnUnexpectedDisconnect: false }),
		);
		expect(store.getState().connectedReader).toEqual(READER);
	});
});
