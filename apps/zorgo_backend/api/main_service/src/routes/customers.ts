import express from "express";
import { z } from "zod";
import { getPool } from "../../lib/db";
import { supabase } from "../../lib/clients";
import {
	createCustomer,
	CustomerCreateSchema,
	CustomerSchema,
	getLocationsForFranchise,
} from "@zorgo/universal";

const router = express.Router();

const QuerySchema = z.object({
	limit: z.coerce.number().int().min(1).max(100).default(50),
	firstName: z.string().optional(),
	lastName: z.string().optional(),
	phone: z.string().optional(),
	email: z.string().optional(),
	// Express query params are strings; "true" → true, anything else → false
	matchSelectedLocation: z
		.string()
		.optional()
		.transform((v) => v === "true"),
});

/**
 * GET /customers
 *
 * Returns customers who have placed an order at the franchise (or a specific
 * location). Auth context determines which franchise/locations are accessible.
 */
router.get("/", async (req, res) => {
	const auth = req.auth;
	const { limit, firstName, lastName, phone, email, matchSelectedLocation } =
		QuerySchema.parse(req.query);

	// Build ILIKE-ready params: wrap in % for partial matching, null skips the filter.
	// Phone: strip non-digits so "555-1234" matches "5551234" in the DB.
	const firstNameIlike = firstName?.trim() ? `%${firstName.trim()}%` : null;
	const lastNameIlike = lastName?.trim() ? `%${lastName.trim()}%` : null;
	const phoneIlike = phone ? `%${phone.replace(/\D/g, "")}%` : null;
	const emailIlike = email?.trim() ? `%${email.trim()}%` : null;

	const pool = getPool();

	// matchSelectedLocation=true  → device's own location(s) only
	// matchSelectedLocation=false → every location in the franchise
	const locationIds = matchSelectedLocation
		? [auth.locationIds[0]]
		: await getLocationsForFranchise(auth.franchiseIds[0]);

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

	res.json({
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

router.post("/create", async (req, res) => {
	
	const request = req.body

	console.log("request", JSON.stringify(request, null, 2));
	
	const { first_name, last_name, phone, email, allow_marketing } =
		CustomerCreateSchema.parse(request);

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

	if (error) {
		res.status(500).json({ error: error.message });
		return;
	}

	res.json(customer);
});

export default router;