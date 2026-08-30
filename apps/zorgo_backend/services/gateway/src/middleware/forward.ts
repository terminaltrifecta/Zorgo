import { createHmac } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { log } from "../logger";

const UPSTREAMS = {
	main: process.env.MAIN_SERVICE_URL!,
	agent: process.env.AGENT_SERVICE_URL!,
	ml: process.env.ML_API_URL!,
} as const;

// Gateway-prefix to strip before forwarding to each upstream.
// Routes like /agent/* need /agent removed so the service sees /invoke/*, etc.
const STRIP_PREFIX: Partial<Record<keyof typeof UPSTREAMS, string>> = {
	agent: "/agent",
};

export function forward(upstream: keyof typeof UPSTREAMS): MiddlewareHandler {
	return async (c) => {
		const auth = c.get("auth") ?? {};
		log.info({ auth, path: c.req.path }, "[gateway:forward] forwarding auth context");
		const b64 = Buffer.from(JSON.stringify(auth)).toString("base64");
		const sig = createHmac("sha256", process.env.GATEWAY_SECRET!)
			.update(b64)
			.digest("hex");

		const prefix = STRIP_PREFIX[upstream];
		const path = prefix ? c.req.path.slice(prefix.length) || "/" : c.req.path;
		const target = new URL(path, UPSTREAMS[upstream]);
		target.search = new URL(c.req.url, "http://x").search;

		const headers = new Headers(c.req.raw.headers);
		headers.set("authorization", ""); // strip original
		headers.set("x-zorgo-auth-context", b64);
		headers.set("x-zorgo-auth-sig", sig);
		headers.set("x-request-id", c.var.requestId);
		// Framing of the inbound request, which says nothing about the one being sent.
		// fetch rejects both outright when they disagree with the body it is given —
		// a chunked upload never has a length to copy, and `transfer-encoding` is
		// invalid on a request fetch frames itself.
		headers.delete("content-length");
		headers.delete("transfer-encoding");

		// Buffered rather than streamed. fetch's 401 handling has to be able to replay
		// the request, and returns a network error when the body has no rewindable
		// source — so forwarding `raw.body` turned every upstream 401 into a
		// `TypeError: fetch failed` that onError reported as a 500.
		const res = await fetch(target, {
			method: c.req.method,
			headers,
			body: ["GET", "HEAD"].includes(c.req.method)
				? undefined
				: await c.req.arrayBuffer(),
			redirect: "manual",
		});

		return new Response(res.body, {
			status: res.status,
			headers: res.headers,
		});
	};
}
