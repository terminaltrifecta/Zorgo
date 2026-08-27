import crypto from "crypto";
import type { Redis } from "@upstash/redis";

export async function generateToken(
	redis: Redis,
	purpose: string,
	data: Record<string, unknown>,
	ttlSeconds: number,
): Promise<string> {
	const token = crypto.randomBytes(32).toString("base64url");
	const key = `zorgo:token:${purpose}:${token}`;
	await redis.set(key, data, { ex: ttlSeconds });
	return token;
}

export async function consumeToken<T extends Record<string, unknown>>(
	redis: Redis,
	token: string,
	purpose: string,
): Promise<T | null> {
	const key = `zorgo:token:${purpose}:${token}`;
	const raw = await redis.getdel(key);
	if (!raw) return null;
	return raw as T;
}

/** Like `consumeToken`, but for links meant to survive repeat opens — never deletes the key. */
export async function peekToken<T extends Record<string, unknown>>(
	redis: Redis,
	token: string,
	purpose: string,
): Promise<T | null> {
	const key = `zorgo:token:${purpose}:${token}`;
	const raw = await redis.get(key);
	if (!raw) return null;
	return raw as T;
}
