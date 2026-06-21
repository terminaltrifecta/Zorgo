import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { MiddlewareHandler } from "hono";

let ratelimit: Ratelimit | null = null;
function getRatelimit() {
	return (ratelimit ??= new Ratelimit({
		redis: Redis.fromEnv(),
		limiter: Ratelimit.slidingWindow(100, "1 m"),
	}));
}

export const rateLimit: MiddlewareHandler = async (c, next) => {
	// ponytail: IP fallback while auth is stubbed; becomes franchiseId once wired
	const key =
		c.get("auth")?.franchiseId?.toString() ??
		c.req.header("x-forwarded-for") ??
		"unknown";

	const { success } = await getRatelimit().limit(key);
	if (!success) return c.json({ error: "Too many requests" }, 429);
	return next();
};
