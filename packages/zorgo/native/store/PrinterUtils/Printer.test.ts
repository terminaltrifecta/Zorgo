import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StarIO10InUseError } from "react-native-star-io10";
import { openWithRetry } from "./Printer";

describe("openWithRetry", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("retries open() on StarIO10InUseError and succeeds once the port frees up", async () => {
		let attempts = 0;
		const printer = {
			open: vi.fn(async () => {
				attempts += 1;
				if (attempts < 3) throw new StarIO10InUseError("port in use");
			}),
		};

		const result = openWithRetry(printer as any);
		await vi.runAllTimersAsync();
		await result;

		expect(attempts).toBe(3);
	});

	it("gives up and rethrows after exhausting retries on a persistent StarIO10InUseError", async () => {
		const printer = {
			open: vi.fn(async () => {
				throw new StarIO10InUseError("port in use");
			}),
		};

		const result = openWithRetry(printer as any);
		const assertion = expect(result).rejects.toBeInstanceOf(StarIO10InUseError);
		await vi.runAllTimersAsync();
		await assertion;
		expect(printer.open).toHaveBeenCalledTimes(4); // initial attempt + 3 retries
	});

	it("does not retry on an unrelated error", async () => {
		const printer = {
			open: vi.fn(async () => {
				throw new Error("something else");
			}),
		};

		await expect(openWithRetry(printer as any)).rejects.toThrow("something else");
		expect(printer.open).toHaveBeenCalledTimes(1);
	});
});
