import { describe, expect, it } from "vitest";
import type { Redis } from "@upstash/redis";
import { consumeToken, generateToken, peekToken } from "./tokenUtils";

function fakeRedis(): Redis {
	const store = new Map<string, unknown>();
	return {
		set: async (key: string, value: unknown) => {
			store.set(key, value);
			return "OK";
		},
		get: async (key: string) => store.get(key) ?? null,
		getdel: async (key: string) => {
			const value = store.get(key) ?? null;
			store.delete(key);
			return value;
		},
	} as unknown as Redis;
}

describe("generateToken / peekToken / consumeToken", () => {
	it("peekToken reads a minted token repeatedly without consuming it", async () => {
		const redis = fakeRedis();
		const token = await generateToken(redis, "order_access", { orderId: 42 }, 60);

		expect(await peekToken(redis, token, "order_access")).toEqual({ orderId: 42 });
		expect(await peekToken(redis, token, "order_access")).toEqual({ orderId: 42 });
	});

	it("peekToken returns null for an unknown token", async () => {
		const redis = fakeRedis();
		expect(await peekToken(redis, "nope", "order_access")).toBeNull();
	});

	it("peekToken is namespaced by purpose — a token minted for one purpose is invisible to another", async () => {
		const redis = fakeRedis();
		const token = await generateToken(redis, "order_access", { orderId: 42 }, 60);
		expect(await peekToken(redis, token, "other_purpose")).toBeNull();
	});

	it("consumeToken deletes on read — a second call sees nothing", async () => {
		const redis = fakeRedis();
		const token = await generateToken(redis, "order_access", { orderId: 42 }, 60);

		expect(await consumeToken(redis, token, "order_access")).toEqual({ orderId: 42 });
		expect(await consumeToken(redis, token, "order_access")).toBeNull();
	});

	it("consumeToken does not affect a later peekToken on the same key — it's already gone", async () => {
		const redis = fakeRedis();
		const token = await generateToken(redis, "order_access", { orderId: 42 }, 60);

		await consumeToken(redis, token, "order_access");
		expect(await peekToken(redis, token, "order_access")).toBeNull();
	});
});
