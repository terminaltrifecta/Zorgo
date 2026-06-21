import { createHmac } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { z } from "zod";

export const authContext = z.object({
	type: z.enum(["jwt", "api_key", "site", "device"]),
	userId: z.string().optional(),
	franchiseIds: z.array(z.number()),
	locationIds: z.array(z.number()),
	deviceId: z.number().optional(),
	platform: z.string().optional(),
});

declare global {
	namespace Express {
		interface Request {
			auth: z.infer<typeof authContext>;
		}
	}
}

// Parses the HMAC-signed auth context forwarded by the gateway.
// main_service is private-network only — all requests arrive via gateway.
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
	const ctx = req.headers["x-zorgo-auth-context"] as string | undefined;
	const sig = req.headers["x-zorgo-auth-sig"] as string | undefined;
	if (!ctx) { next(); return; }

	const expected = createHmac("sha256", process.env.GATEWAY_SECRET!).update(ctx).digest("hex");
	if (!sig || sig !== expected) { res.status(401).json({ error: "Invalid gateway signature" }); return; }

	try {
		req.auth = authContext.parse(JSON.parse(Buffer.from(ctx, "base64").toString("utf8")));
		next();
	} catch {
		res.status(401).json({ error: "Invalid auth context" });
	}
}
