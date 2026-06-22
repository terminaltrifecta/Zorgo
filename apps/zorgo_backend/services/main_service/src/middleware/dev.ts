import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "./auth";

export const devMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
	if (process.env.NODE_ENV !== "development") {
		return c.json({ error: "This endpoint is only available in development mode" }, 403);
	}
	await next();
};
