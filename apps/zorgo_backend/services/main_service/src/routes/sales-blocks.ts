import { Hono } from "hono";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import type { AppEnv } from "../middleware/auth";
import type { SalesBlock } from "@zorgo/universal/utils/salesUtils";

const app = new Hono<AppEnv>();

// sales_blocks has no RLS policies (service-role only, see the ZOR-354 migration) —
// this route is the only way a browser client can read block state for the map.
const querySchema = z.object({
	// H3 cell IDs currently visible on the map, comma-separated.
	ids: z.string().min(1).transform((s) => s.split(",")),
});

app.get("/", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = querySchema.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
	if (!parsed.success) return c.json({ error: "Invalid query" }, 400);

	const { data, error } = await supabase
		.from("sales_blocks")
		.select("*")
		.in("id", parsed.data.ids);
	if (error) return c.json({ error: error.message }, 500);

	return c.json({ rows: (data ?? []) as SalesBlock[] });
});

export default app;
