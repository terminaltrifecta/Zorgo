import { Hono } from "hono";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { paginate } from "../../lib/pagination";
import type { AppEnv } from "../middleware/auth";
import type { Lead } from "@zorgo/universal/utils/salesUtils";

const app = new Hono<AppEnv>();

const paginationSchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

app.get("/", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const parsed = paginationSchema.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
	if (!parsed.success) return c.json({ error: "Invalid query" }, 400);
	const { page, pageSize } = parsed.data;

	const result = await paginate<Lead>(
		page,
		pageSize,
		async (limit, offset) => {
			const { data, error } = await supabase
				.from("leads")
				.select("*")
				.order("created_at", { ascending: false })
				.range(offset, offset + limit - 1);
			if (error) throw new Error(error.message);
			return (data ?? []) as Lead[];
		},
		async () => {
			const { count, error } = await supabase
				.from("leads")
				.select("*", { count: "exact", head: true });
			if (error) throw new Error(error.message);
			return count ?? 0;
		},
	);

	return c.json(result);
});

app.patch("/:id", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const id = c.req.param("id");
	const body = await c.req.json();

	// Only allow safe field updates — pipeline_stage for now.
	const patchSchema = z.object({
		pipeline_stage: z.enum(['new', 'contacted', 'demoing', 'won', 'lost']).optional(),
		assigned_rep: z.string().uuid().nullable().optional(),
	});
	const parsed = patchSchema.safeParse(body);
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);

	const { data, error } = await supabase
		.from("leads")
		.update(parsed.data)
		.eq("id", id)
		.select("*")
		.single();

	if (error) return c.json({ error: error.message }, 500);
	return c.json(data);
});

app.delete("/", async (c) => {
	const auth = c.get("auth");
	if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);

	const body = await c.req.json().catch(() => ({}));
	const parsed = z.object({ ids: z.array(z.string().uuid()).min(1) }).safeParse(body);
	if (!parsed.success) return c.json({ error: "Invalid body" }, 400);

	const { error } = await supabase.from("leads").delete().in("id", parsed.data.ids);
	if (error) return c.json({ error: error.message }, 500);
	return c.json({ ok: true });
});

export default app;
