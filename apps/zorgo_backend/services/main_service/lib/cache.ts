import { redis } from "./clients";

export async function cached<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
	const hit = await redis.get(key);
	if (hit !== null) return JSON.parse(hit) as T;
	const value = await fn();
	await redis.setex(key, ttlSeconds, JSON.stringify(value));
	return value;
}
