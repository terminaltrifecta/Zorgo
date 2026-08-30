import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import contactRoute from "./index";

const h = vi.hoisted(() => ({
	sendResult: { sent: ["ok"], errors: [] as string[] },
	sentCalls: [] as any[],
	subscribers: [{ userId: "u1", email: "manager@shop.com", channels: ["email"] }] as any[],
	contactConfig: null as unknown,
	foodTruckConfig: null as unknown,
	slot: { key: "careers", kind: "capability" } as unknown,
}));

const FOOD_TRUCK_CONFIG = {
	base_price_per_person_cents: 1600,
	default_service_hours: 3,
	additional_hour_rate_cents: 15000,
	service_fee_percent: 15,
	sales_tax_percent: 6,
	minimum_booking_fee_cents: 200000,
	date_hold_deposit_cents: 35000,
	add_ons: [
		{ key: "greek_salad", label: "Greek Salad", description: null, price_per_person_cents: 300 },
	],
};

vi.mock("@zorgo/backend", () => ({
	fetchFranchiseBranding: async () => ({
		franchise: { franchise_id: 15, name: "Zestia" },
		franchiseName: "Zestia",
		branding: { primary: "#e85d26" },
	}),
	emailSubject: (p: { audience: string; name: string; customerName?: string; location?: string | null }) =>
		`${p.location ? `[${p.location}] ` : ""}${p.name}${p.customerName ? ` - ${p.customerName}` : ""}`,
	customerDisplayName: (c: { first_name: string; last_name?: string }) =>
		[c.first_name, c.last_name].filter(Boolean).join(" "),
	emailFrom: (name: string, address = "confirmation") => `${name} Website <${address}@emails.zorgo.ai>`,
	subscribersForCategory: async () => h.subscribers,
	sendNotificationEmail: async (p: any) => {
		h.sentCalls.push(p);
		return h.sendResult;
	},
}));

vi.mock("@zorgo/universal/franchiseFeatureConfigs", () => ({
	// Feature-aware: the quote routes ask for both "contact" (the inbox) and
	// "food_truck" (the price catalog), and a null catalog is a real 404 path.
	getFranchiseFeatureConfig: async (_fid: number, feature: string) =>
		feature === "food_truck" ? h.foodTruckConfig : h.contactConfig,
	resolveContactSlot: (_key: string, _config: unknown) => h.slot,
}));

vi.mock("@react-email/render", () => ({
	render: async () => "<html/>",
}));

vi.mock("../../../lib/clients", () => ({
	supabase: {},
	resend: {},
}));

vi.mock("../../server", () => ({
	log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

const app = new Hono().route("/contact", contactRoute);

beforeEach(() => {
	h.sendResult = { sent: ["ok"], errors: [] };
	h.sentCalls.length = 0;
	h.subscribers = [{ userId: "u1", email: "manager@shop.com", channels: ["email"] }];
	h.contactConfig = null;
	h.foodTruckConfig = FOOD_TRUCK_CONFIG;
	h.slot = { key: "careers", kind: "capability" };
});

function postForm(path: string, fields: Record<string, string>, files: { name: string; content: string }[] = []) {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.append(k, v);
	for (const f of files) body.append("files", new File([f.content], f.name, { type: "text/plain" }));
	return app.request(path, { method: "POST", body });
}

describe("POST /contact/:franchiseId", () => {
	it("rejects an invalid franchiseId", async () => {
		const res = await postForm("/contact/not-a-number", { firstName: "Jane" });
		expect(res.status).toBe(400);
	});

	it("404s when the resolved category slot is disabled", async () => {
		h.slot = null;
		const res = await postForm("/contact/15", { firstName: "Jane", category: "General Inquiry" });
		expect(res.status).toBe(404);
	});

	it("500s when nobody is subscribed to the category", async () => {
		h.subscribers = [];
		const res = await postForm("/contact/15", { firstName: "Jane", category: "General Inquiry" });
		expect(res.status).toBe(500);
		expect(h.sentCalls).toHaveLength(0);
	});

	it("sends with attachments and a franchise-branded from name", async () => {
		const res = await postForm(
			"/contact/15",
			{ firstName: "Jane", lastName: "Doe", email: "jane@example.com", subject: "Hi", category: "General Inquiry" },
			[{ name: "resume.pdf", content: "hello" }],
		);

		expect(res.status).toBe(200);
		expect(h.sentCalls).toHaveLength(1);
		expect(h.sentCalls[0].from).toBe("Zestia Website <forms@emails.zorgo.ai>");
		expect(h.sentCalls[0].subject).toBe("General Inquiry Request - Jane Doe");
		expect(h.sentCalls[0].attachments).toHaveLength(1);
		expect(h.sentCalls[0].attachments[0].filename).toBe("resume.pdf");
		expect(h.sentCalls[0].recipients).toEqual(h.subscribers);
	});

	it("brackets the location in the subject when one is submitted", async () => {
		await postForm("/contact/15", {
			firstName: "Jane",
			lastName: "Doe",
			category: "General Inquiry",
			location: "Warren",
		});
		expect(h.sentCalls[0].subject).toBe("[Warren] General Inquiry Request - Jane Doe");
	});

	it("500s and surfaces resend errors", async () => {
		h.sendResult = { sent: [], errors: ["resend exploded"] };
		const res = await postForm("/contact/15", { firstName: "Jane", category: "General Inquiry" });
		expect(res.status).toBe(500);
	});
});

describe("POST /contact/:franchiseId/quote", () => {
	const quote = {
		type: "foodTruckInquiry",
		firstName: "Jane",
		lastName: "Doe",
		email: "jane@example.com",
		phone: "555",
		eventType: "Party",
		eventDate: "2026-05-10",
		startTime: "17:00",
		endTime: "21:00",
		eventLocation: "Detroit",
		guests: 120,
		addOns: [],
		extraHours: 0,
		estimatedTotalCents: 100,
		estimatedTotalDollars: 1,
		notes: "",
	};

	function postQuote(path: string, body: unknown) {
		return app.request(path, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		});
	}

	it("404s when the franchise has no food_truck slot configured", async () => {
		h.slot = null;
		const res = await postQuote("/contact/15/quote", quote);
		expect(res.status).toBe(404);
		expect(h.sentCalls).toHaveLength(0);
	});

	it("404s when the resolved slot is not a custom slot", async () => {
		h.slot = { key: "food_truck", kind: "capability" };
		const res = await postQuote("/contact/15/quote", quote);
		expect(res.status).toBe(404);
	});

	it("sends to the configured custom inbox", async () => {
		h.slot = { key: "food_truck", kind: "custom", email: "trucks@example.com", label: "Food Truck" };
		const res = await postQuote("/contact/15/quote", quote);

		expect(res.status).toBe(200);
		expect(h.sentCalls).toHaveLength(1);
		expect(h.sentCalls[0].recipients).toEqual([{ email: "trucks@example.com", channels: ["email"] }]);
		// No location dimension for a food truck quote — never bracketed.
		expect(h.sentCalls[0].subject).toBe("Food Truck Request - Jane Doe");
	});

	it("400s on an unsupported quote body", async () => {
		const res = await postQuote("/contact/15/quote", { type: "somethingElse" });
		expect(res.status).toBe(400);
	});

	it("404s when the franchise has no food_truck price catalog", async () => {
		h.slot = { key: "food_truck", kind: "custom", email: "trucks@example.com", label: "Food Truck" };
		h.foodTruckConfig = null;
		const res = await postQuote("/contact/15/quote", quote);
		expect(res.status).toBe(404);
		expect(h.sentCalls).toHaveLength(0);
	});

	// An add-on key the catalog doesn't carry used to price at $0 and still send.
	it("400s on an unknown add-on rather than quoting it free", async () => {
		h.slot = { key: "food_truck", kind: "custom", email: "trucks@example.com", label: "Food Truck" };
		const res = await postQuote("/contact/15/quote", { ...quote, addOns: ["Greek Salad"] });
		expect(res.status).toBe(400);
		expect(h.sentCalls).toHaveLength(0);
	});

	it("422s a quote below the minimum booking fee", async () => {
		h.slot = { key: "food_truck", kind: "custom", email: "trucks@example.com", label: "Food Truck" };
		const res = await postQuote("/contact/15/quote", { ...quote, guests: 10 });
		expect(res.status).toBe(422);
		expect(await res.json()).toMatchObject({ minimumBookingFeeCents: 200000 });
		expect(h.sentCalls).toHaveLength(0);
	});

	it("prices from the catalog, not from what the client claims the total is", async () => {
		h.slot = { key: "food_truck", kind: "custom", email: "trucks@example.com", label: "Food Truck" };
		const res = await postQuote("/contact/15/quote", { ...quote, guests: 10, estimatedTotalCents: 999999 });
		expect(res.status).toBe(422);
	});
});
