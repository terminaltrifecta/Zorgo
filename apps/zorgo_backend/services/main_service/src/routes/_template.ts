/**
 * Canonical route template for main-service.
 * Copy this file when adding a new route, fill in the schema and handler body.
 *
 * Patterns enforced here:
 *   1. Zod schemas at the top of the file — visible at a glance
 *   2. zValidator as a handler arg — bad input never reaches your code
 *   3. c.get('auth') — typed AuthContext | undefined from gateway
 *   4. { data } on success, { error } on failure — consistent shape for clients
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { hasAccess } from "@zorgo/universal";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

// --- Schemas (define all input shapes here, before any handlers) ---

const QuerySchema = z.object({
	locationId: z.coerce.number().int().positive(),
	limit: z.coerce.number().int().min(1).max(100).default(20),
});

const BodySchema = z.object({
	name: z.string().min(1).max(200),
	locationId: z.number().int().positive(),
});

// --- Handlers ---

// GET /your-route?locationId=1
app.get("/", zValidator("query", QuerySchema), async (c) => {
	const { locationId, limit } = c.req.valid("query");
	const auth = c.get("auth");

	// Auth guard: verify the caller has access to this location
	if (!hasAccess(auth, { locationId })) {
		return c.json({ error: "Not authorized for this location" }, 403);
	}

	// Business logic here...
	const results: unknown[] = [];

	// Pattern 4: always { data } on success
	return c.json({ data: results });
});

// POST /your-route
app.post("/", zValidator("json", BodySchema), async (c) => {
	const { name, locationId } = c.req.valid("json");
	const auth = c.get("auth");

	if (!hasAccess(auth, { locationId })) {
		return c.json({ error: "Not authorized for this location" }, 403);
	}

	log.info({ locationId, name }, "Creating item");

	// Business logic here...

	return c.json({ data: { created: true } }, 201);
});

export default app;
