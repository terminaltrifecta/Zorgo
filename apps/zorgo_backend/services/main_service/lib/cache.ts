import { redis } from "./clients";

export async function cached<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
	const hit = await redis.get<T>(key);
	if (hit !== null) return hit;
	const value = await fn();
	await redis.setex(key, ttlSeconds, value);
	return value;
}