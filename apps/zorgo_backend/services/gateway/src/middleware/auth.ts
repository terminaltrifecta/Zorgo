import type { MiddlewareHandler } from "hono";
import type { AuthContext } from "@zorgo/universal";

// ponytail: stub — implement with jose + Supabase JWKS in phase 2
async function verifyJWT(_token: string): Promise<AuthContext | null> {
	return null;
}

export const auth: MiddlewareHandler = async (c, next) => {
	const token = c.req.header("Authorization")?.replace("Bearer ", "");
	if (!token) return c.json({ error: "Unauthorized" }, 401);

	const ctx = await verifyJWT(token);
	if (!ctx) return c.json({ error: "Unauthorized" }, 401);

	c.set("auth", ctx);
	return next();
};
