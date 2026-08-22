import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import contactRoute from "./index";

const h = vi.hoisted(() => ({
	sendResult: { sent: ["ok"], errors: [] as string[] },
	sentCalls: [] as any[],
	subscribers: [{ userId: "u1", email: "manager@shop.com", channels: ["email"] }] as any[],
	contactConfig: null as unknown,
	slot: { key: "careers", kind: "capability" } as unknown,
}));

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
	getFranchiseFeatureConfig: async () => h.contactConfig,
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
		guests: 50,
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
});
