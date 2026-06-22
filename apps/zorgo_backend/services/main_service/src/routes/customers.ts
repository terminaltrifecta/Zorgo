import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getPool } from "../../lib/db";
import { supabase } from "../../lib/clients";
import { createCustomer, CustomerCreateSchema, getLocationsForFranchise } from "@zorgo/universal";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const QuerySchema = z.object({
	limit: z.coerce.number().int().min(1).max(100).default(50),
	firstName: z.string().optional(),
	lastName: z.string().optional(),
	phone: z.string().optional(),
	email: z.string().optional(),
	matchSelectedLocation: z.string().optional().transform((v) => v === "true"),
});

app.get("/", zValidator("query", QuerySchema), async (c) => {
	const auth = c.get("auth");
	const { limit, firstName, lastName, phone, email, matchSelectedLocation } = c.req.valid("query");

	const firstNameIlike = firstName?.trim() ? `%${firstName.trim()}%` : null;
	const lastNameIlike = lastName?.trim() ? `%${lastName.trim()}%` : null;
	const phoneIlike = phone ? `%${phone.replace(/\D/g, "")}%` : null;
	const emailIlike = email?.trim() ? `%${email.trim()}%` : null;

	const pool = getPool();

	const locationIds = matchSelectedLocation
		? [auth!.locationIds[0]]
		: await getLocationsForFranchise(auth!.franchiseIds[0]);

	const { rows } = await pool.query(
		`
		SELECT DISTINCT c.*
		FROM customers c
		JOIN orders o ON o.customer_id = c.customer_id
		WHERE o.location_id = ANY($1::int[])
		  AND ($2::text IS NULL OR c.first_name ILIKE $2)
		  AND ($3::text IS NULL OR c.last_name ILIKE $3)
		  AND ($4::text IS NULL OR c.phone_number::text ILIKE $4)
		  AND ($5::text IS NULL OR c.email ILIKE $5)
		LIMIT $6
		`,
		[locationIds, firstNameIlike, lastNameIlike, phoneIlike, emailIlike, limit],
	);

	return c.json({
		customers: rows.map((r) => ({
			customer_id: r.customer_id,
			first_name: r.first_name ?? "",
			last_name: r.last_name ?? "",
			phone: r.phone_number ?? "",
			email: r.email ?? undefined,
			allow_marketing: r.allow_marketing ?? false,
		})),
	});
});

app.post("/create", async (c) => {
	const { first_name, last_name, phone, email, allow_marketing } =
		CustomerCreateSchema.parse(await c.req.json());

	const { data: customer, error } = await supabase
		.from("customers")
		.upsert({
			first_name,
			last_name,
			phone_number: parseInt(phone),
			email,
			allow_marketing,
		})
		.select()
		.single();

	if (error) return c.json({ error: error.message }, 500);

	return c.json(customer);
});

export default app;
