import { createHmac } from "node:crypto";
import type { MiddlewareHandler } from "hono";

const UPSTREAMS = {
	main: process.env.MAIN_SERVICE_URL!,
	agent: process.env.AGENT_SERVICE_URL!,
	ml: process.env.ML_API_URL!,
} as const;

export function forward(upstream: keyof typeof UPSTREAMS): MiddlewareHandler {
	return async (c) => {
		const auth = c.get("auth") ?? {};
		const ctx = JSON.stringify(auth);
		const sig = createHmac("sha256", process.env.GATEWAY_SECRET!)
			.update(ctx)
			.digest("hex");

		const target = new URL(c.req.path, UPSTREAMS[upstream]);
		target.search = new URL(c.req.url, "http://x").search;

		const headers = new Headers(c.req.raw.headers);
		headers.set("authorization", ""); // strip original
		headers.set("x-zorgo-auth-context", Buffer.from(ctx).toString("base64"));
		headers.set("x-zorgo-auth-sig", sig);
		headers.set("x-request-id", c.var.requestId);

		const res = await fetch(target, {
			method: c.req.method,
			headers,
			body: ["GET", "HEAD"].includes(c.req.method)
				? undefined
				: c.req.raw.body,
			// @ts-expect-error — Node 18 requires this for streaming request bodies
			duplex: "half",
		});

		return new Response(res.body, {
			status: res.status,
			headers: res.headers,
		});
	};
}
