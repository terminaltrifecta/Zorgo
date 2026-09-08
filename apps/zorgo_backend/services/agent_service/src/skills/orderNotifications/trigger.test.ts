import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Order } from "@zorgo/universal";
import type { SkillTriggerContext } from "../../engine/types";

const h = vi.hoisted(() => ({
	emails: [] as Array<{ recipients: any[]; subject: string; html?: string; attachments?: unknown[] }>,
	texts: [] as Array<{ recipients: any[]; body: string | ((r: any) => string) }>,
	emailResult: { sent: ["ok"], errors: [] as string[] },
	smsResult: { sent: ["ok"], errors: [] as string[] },
	subscribers: [] as any[],
	subscribersCalls: [] as Array<[number, number]>,
	order: null as Order | null,
	franchise: { franchise_id: 7, name: "Amigos", site_url: "https://mockrestaurant.test" } as {
		franchise_id: number;
		name: string;
		site_url?: string;
	} | null,
	logged: [] as Array<{ name: string; payload: any }>,
	tokenCalls: [] as Array<{ purpose: string; data: unknown }>,
	confirmUrls: [] as string[],
	customerRequestUrls: [] as string[],
	customerConfirmedUrls: [] as string[],
	staffConfirmedUrls: [] as string[],
	orderConfirmationUrls: [] as string[],
	rescheduledUrls: [] as string[],
}));

vi.mock("@zorgo/backend", () => ({
	OPT_OUT_FOOTER: "\nReply STOP to opt out",
	CustomerCateringConfirmedEmail: (props: { orderUrl: string }) => {
		h.customerConfirmedUrls.push(props.orderUrl);
		return null;
	},
	CustomerCateringRequestEmail: (props: { orderUrl: string }) => {
		h.customerRequestUrls.push(props.orderUrl);
		return null;
	},
	FranchiseCateringRequestEmail: (props: { confirmUrl: string }) => {
		h.confirmUrls.push(props.confirmUrl);
		return null;
	},
	StaffCateringConfirmedEmail: (props: { orderUrl: string }) => {
		h.staffConfirmedUrls.push(props.orderUrl);
		return null;
	},
	OrderConfirmationEmail: (props: { orderUrl: string }) => {
		h.orderConfirmationUrls.push(props.orderUrl);
		return null;
	},
	OrderRescheduledEmail: (props: { orderUrl: string }) => {
		h.rescheduledUrls.push(props.orderUrl);
		return null;
	},
	FRANCHISE_CATERING_REQUEST_EMAIL_NAME: "Catering Request",
	CUSTOMER_CATERING_REQUEST_EMAIL_NAME: "Catering Request Received",
	STAFF_CATERING_CONFIRMED_EMAIL_NAME: "Catering Order Confirmed",
	CUSTOMER_CATERING_CONFIRMED_EMAIL_NAME: "Catering Order Confirmed",
	ORDER_CONFIRMATION_EMAIL_NAME: "Order Confirmation",
	ORDER_RESCHEDULED_EMAIL_NAME: "Order Time Updated",
	generateOrderPdf: async () => Buffer.from("pdf"),
	ORDER_PDF_BRIEF: { eventDetails: true, items: true, addOns: true, components: true, pricing: true },
	customerDisplayName: (c: { first_name: string; last_name?: string }) =>
		[c.first_name, c.last_name].filter(Boolean).join(" "),
	emailFrom: (name: string, address = "confirmation") => `${name} Website <${address}@emails.zorgo.ai>`,
	emailSubject: (p: { audience: "staff" | "customer"; name: string; customerName?: string; location?: string | null }) =>
		p.audience === "customer"
			? p.name
			: `${p.location ? `[${p.location}] ` : ""}${p.name}${p.customerName ? ` - ${p.customerName}` : ""}`,
	fetchFranchiseBranding: async (franchiseId: number) => ({
		franchise: h.franchise ? { ...h.franchise, franchise_id: franchiseId } : null,
		franchiseName: h.franchise?.name ?? "Restaurant",
		branding: { primary: "#ff0000" },
	}),
	subscribersForLocation: async (locationId: number, franchiseId: number) => {
		h.subscribersCalls.push([locationId, franchiseId]);
		return h.subscribers;
	},
	sendNotificationEmail: async (p: any) => {
		h.emails.push({ recipients: p.recipients, subject: p.subject, attachments: p.attachments, html: p.html });
		return h.emailResult;
	},
	sendNotificationSms: async (p: any) => {
		h.texts.push({ recipients: p.recipients, body: p.body });
		return h.smsResult;
	},
}));

vi.mock("@zorgo/backend/orders/fetch", () => ({
	fetchOrder: async () => h.order,
}));

vi.mock("@zorgo/backend/tokenUtils", () => ({
	generateToken: async (_redis: unknown, purpose: string, data: unknown) => {
		h.tokenCalls.push({ purpose, data });
		return "tok";
	},
}));

vi.mock("@zorgo/backend/orders/access", () => ({
	ORDER_ACCESS_TOKEN_PURPOSE: "order_access",
	// Mirrors the real mintOrderToken (which now lives in @zorgo/backend/orders/
	// so main_service can mint the same customer token) and records the payload,
	// which is what the assertions below actually care about: a customer link
	// carries only orderId, a staff link also carries userId.
	mintOrderToken: async (_redis: unknown, orderId: number, userId?: string) => {
		h.tokenCalls.push({
			purpose: "order_access",
			data: { orderId, ...(userId && { userId }) },
		});
		return "tok";
	},
}));

vi.mock("@react-email/render", () => ({
	render: async () => "<html/>",
}));

vi.mock("@zorgo/universal", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@zorgo/universal")>();
	return { ...actual, getOrderComponentBreakdown: () => [] };
});

vi.mock("../../../lib/clients", () => ({
	redis: {},
	resend: {},
	event: {
		info: (d: { name: string }, payload: unknown) => h.logged.push({ name: d.name, payload }),
	},
}));

import { buildAlert } from "./alert";
import { onTrigger, triggerConfig } from "./trigger";

const supabase = {
	from: (table: string) => {
		const rows: Record<string, unknown> = {
			locations: { address: "1 Main St" },
		};
		const chain: any = {
			select: () => chain,
			eq: () => chain,
			in: () => Promise.resolve({ data: [], error: null }),
			maybeSingle: () => Promise.resolve({ data: rows[table] ?? null, error: null }),
			single: () => Promise.resolve({ data: rows[table] ?? null, error: null }),
		};
		return chain;
	},
} as any;

function makeOrder(overrides: Partial<Order> = {}): Order {
	return {
		order_id: 42,
		order_code: "A42",
		customer: {
			customer_id: 1,
			first_name: "Sam",
			last_name: "Doe",
			phone: "555",
			email: "sam@example.com",
		},
		location_id: 3,
		location_name: "Downtown",
		method_id: 1,
		type_id: 1,
		time_placed: new Date("2026-03-01T12:00:00Z"),
		items: [{ item_id: 9, name: "Taco", quantity: 1, price: 500 } as any],
		order_status: 1,
		charges: [{ id: 1, total: 1000, subtotal: 900, tax: 100, charge_status: 1 }],
		...overrides,
	} as Order;
}

function context(eventName: string, payload: Record<string, unknown> = { orderId: 42 }): SkillTriggerContext {
	return {
		supabase,
		franchiseId: 7,
		locationId: 3,
		skillConfig: {},
		invokedBy: { type: "event", eventName, eventPayload: payload },
	};
}

const staff = [{ userId: "u1", email: "boss@shop.com", phone: "+15551234567", channels: ["email", "sms"] }];

beforeEach(() => {
	process.env.ZORGO_SITE_URL = "https://zorgotech.test";
	h.emails.length = 0;
	h.texts.length = 0;
	h.subscribersCalls.length = 0;
	h.logged.length = 0;
	h.tokenCalls.length = 0;
	h.confirmUrls.length = 0;
	h.customerRequestUrls.length = 0;
	h.customerConfirmedUrls.length = 0;
	h.staffConfirmedUrls.length = 0;
	h.orderConfirmationUrls.length = 0;
	h.rescheduledUrls.length = 0;
	h.emailResult = { sent: ["ok"], errors: [] };
	h.smsResult = { sent: ["ok"], errors: [] };
	h.subscribers = staff;
	h.order = makeOrder();
	h.franchise = { franchise_id: 7, name: "Amigos", site_url: "https://mockrestaurant.test" };
});

describe("orderNotifications trigger config", () => {
	it("subscribes to the four descriptors it handles", () => {
		expect(triggerConfig.events).toEqual([
			"order.catering.requested",
			"order.catering.confirmed",
			"order.completed",
			"order.rescheduled",
		]);
	});
});

describe("order.catering.requested", () => {
	it("sends the staff brief with the PDF, the staff text, and the customer request email", async () => {
		await onTrigger(context("order.catering.requested"));

		expect(h.emails).toHaveLength(2);
		expect(h.emails[0].subject).toBe("[Downtown] Catering Request - Sam Doe");
		expect(h.emails[0].recipients).toBe(staff);
		expect(h.emails[0].attachments).toEqual([
			{ filename: "catering-brief-42.pdf", content: Buffer.from("pdf") },
		]);
		expect(h.emails[1].subject).toBe("Catering Request Received");
		expect(h.emails[1].recipients).toEqual([{ email: "sam@example.com", channels: ["email"] }]);

		expect(h.texts).toHaveLength(1);
		const body = (h.texts[0].body as (r: any) => string)(staff[0]);
		expect(body).toContain("New Amigos catering request #A42");
		expect(body).toContain("Reply STOP to opt out");
		expect(body).toMatch(/https:\/\/zorgotech\.test\/order\/42\?token=/);
	});

	it("resolves recipients at the order's location, not the job's", async () => {
		h.order = makeOrder({ location_id: 11 });
		await onTrigger(context("order.catering.requested"));
		expect(h.subscribersCalls).toEqual([[11, 7]]);
	});

	it("skips the customer email when the order has no customer email", async () => {
		h.order = makeOrder({ customer: { ...makeOrder().customer, email: undefined } as any });
		await onTrigger(context("order.catering.requested"));
		expect(h.emails).toHaveLength(1);
	});

	// Channel filtering belongs to the transports (and consent to subscribersForLocation);
	// the skill must hand both the same list rather than second-guessing it.
	it("hands the identical recipient list to both transports", async () => {
		await onTrigger(context("order.catering.requested"));
		expect(h.texts[0].recipients).toBe(h.emails[0].recipients);
	});

	// The token is what a token-based confirm authorizes against, so it must carry the
	// specific recipient's own identity — never a shared link everyone acts through. SMS
	// gets one too now (ZOR-406) since the text carries the same per-recipient link.
	it("mints one order-access token per recipient reachable by email or sms, carrying their own userId when known", async () => {
		h.subscribers = [
			{ userId: "u1", email: "boss@shop.com", channels: ["email"] },
			{ email: "steve@shop.com", channels: ["email"] }, // legacy address, no matching account
			{ userId: "u3", phone: "+15551234567", channels: ["sms"] },
		];

		await onTrigger(context("order.catering.requested"));

		expect(h.tokenCalls.slice(0, 3)).toEqual([
			{ purpose: "order_access", data: { orderId: 42, userId: "u1" } },
			{ purpose: "order_access", data: { orderId: 42 } },
			{ purpose: "order_access", data: { orderId: 42, userId: "u3" } },
		]);
	});

	it("mints nothing for a recipient reachable on neither channel", async () => {
		h.subscribers = [{ userId: "u3", channels: [] }];
		await onTrigger(context("order.catering.requested"));
		expect(h.tokenCalls).toEqual([
			// the customer link only — no staff recipient qualified
			{ purpose: "order_access", data: { orderId: 42 } },
		]);
	});

	// ZOR-406: the confirm button now leads to the shared order page, not the retired
	// /catering/confirm page.
	it("points the franchise email's confirm link at the order page, not the old confirm page", async () => {
		await onTrigger(context("order.catering.requested"));
		expect(h.confirmUrls[0]).toMatch(/^https:\/\/zorgotech\.test\/order\/42\?token=/);
	});

	// ZOR-422: every order email carries a customer link, not just the staff confirm one.
	// The customer link points at the franchise's own zorgo/next site, never zorgotech —
	// zorgotech is the staff dashboard, which is what the confirm link above is for.
	it("gives the customer request email its own order link, minted with no userId", async () => {
		await onTrigger(context("order.catering.requested"));
		expect(h.customerRequestUrls[0]).toMatch(/^https:\/\/mockrestaurant\.test\/order\/42\?token=/);
		expect(h.tokenCalls.at(-1)).toEqual({ purpose: "order_access", data: { orderId: 42 } });
	});

	it("mints no customer link when the flow is staff-only", async () => {
		await onTrigger(context("order.catering.requested", { orderId: 42, staffOnly: true }));
		expect(h.customerRequestUrls).toEqual([]);
	});

	// ZOR-431: Amigos Street Tacos and Frontera Grill still run their legacy site, which
	// has no /order page — their customer link is omitted, not pointed at zorgotech.
	it("omits the customer link for a franchise still on its legacy site", async () => {
		h.franchise = { franchise_id: 1, name: "Amigos Street Tacos", site_url: "https://amigosstreettacos.net" };
		await onTrigger({ ...context("order.catering.requested"), franchiseId: 1 });
		expect(h.customerRequestUrls).toEqual([undefined]);
		// the staff confirm link is untouched — it's the zorgotech dashboard either way
		expect(h.confirmUrls[0]).toMatch(/^https:\/\/zorgotech\.test\/order\/42\?token=/);
	});

	it("omits the customer link for a franchise with no site_url yet", async () => {
		h.franchise = { franchise_id: 9, name: "Brand New Franchise" };
		await onTrigger(context("order.catering.requested"));
		expect(h.customerRequestUrls).toEqual([undefined]);
	});

	// The old builder tolerated a missing ZORGO_SITE_URL by silently emitting a relative
	// link; buildOrderUrl fails loudly instead, so a misconfigured deploy errors out here
	// rather than mailing a broken confirm link.
	it("throws rather than mailing a relative link when ZORGO_SITE_URL is unset", async () => {
		delete process.env.ZORGO_SITE_URL;
		await expect(onTrigger(context("order.catering.requested"))).rejects.toThrow(/ZORGO_SITE_URL/);
	});
});

describe("order.catering.confirmed", () => {
	it("sends staff email + text and the customer confirmation, and logs the send", async () => {
		await onTrigger(context("order.catering.confirmed"));

		expect(h.emails.map((e) => e.subject)).toEqual([
			"[Downtown] Catering Order Confirmed - Sam Doe",
			"Catering Order Confirmed",
		]);
		expect(h.texts).toHaveLength(1);
		expect(h.logged).toEqual([
			{
				name: "order.confirmation_email_sent",
				payload: { orderId: 42, recipient: "sam@example.com" },
			},
		]);
	});

	it("does not log a confirmation email that failed to send", async () => {
		h.emailResult = { sent: [], errors: ["resend exploded"] };
		await onTrigger(context("order.catering.confirmed"));
		expect(h.logged).toEqual([]);
	});

	// ZOR-422/ZOR-406: the confirmed notice has no confirm button, but it still gives
	// its reader a link — staff their own, the customer a userId-less one.
	it("gives both the staff-confirmed and customer-confirmed emails their own order link", async () => {
		await onTrigger(context("order.catering.confirmed"));
		expect(h.staffConfirmedUrls[0]).toMatch(/^https:\/\/zorgotech\.test\/order\/42\?token=/);
		expect(h.customerConfirmedUrls[0]).toMatch(/^https:\/\/mockrestaurant\.test\/order\/42\?token=/);
		expect(h.tokenCalls).toEqual([
			{ purpose: "order_access", data: { orderId: 42, userId: "u1" } },
			{ purpose: "order_access", data: { orderId: 42 } },
		]);
	});

	it("omits the customer link but keeps the staff link for a legacy-site franchise", async () => {
		h.franchise = { franchise_id: 2, name: "Frontera Grill", site_url: "https://frontera-grill.com" };
		await onTrigger({ ...context("order.catering.confirmed"), franchiseId: 2 });
		expect(h.customerConfirmedUrls).toEqual([undefined]);
		expect(h.staffConfirmedUrls[0]).toMatch(/^https:\/\/zorgotech\.test\/order\/42\?token=/);
	});
});

describe("order.completed", () => {
	it("emails the customer their receipt and never touches staff subscribers", async () => {
		const out = await onTrigger(context("order.completed"));

		expect(h.emails).toHaveLength(1);
		expect(h.emails[0].subject).toBe("Order Confirmation");
		expect(h.emails[0].recipients).toEqual([{ email: "sam@example.com", channels: ["email"] }]);
		expect(h.texts).toHaveLength(0);
		expect(h.subscribersCalls).toEqual([]);
		expect(out[0].skillData.staffRecipients).toBeUndefined();
	});

	// ZOR-422: the walk-up/online receipt is a static status email today — this is the case
	// the widening was written for.
	it("gives the receipt a userId-less order link", async () => {
		await onTrigger(context("order.completed"));
		expect(h.orderConfirmationUrls[0]).toMatch(/^https:\/\/mockrestaurant\.test\/order\/42\?token=/);
		expect(h.tokenCalls).toEqual([{ purpose: "order_access", data: { orderId: 42 } }]);
	});

	it("still emails the receipt for a legacy-site franchise, just without the order link", async () => {
		h.franchise = { franchise_id: 1, name: "Amigos Street Tacos", site_url: "https://amigosstreettacos.net" };
		await onTrigger({ ...context("order.completed"), franchiseId: 1 });
		expect(h.emails).toHaveLength(1);
		expect(h.orderConfirmationUrls).toEqual([undefined]);
		expect(h.tokenCalls).toEqual([]);
	});

	// Catering orders get their receipt from the confirmed flow; this guard is what stops
	// a catering customer being emailed twice for one order.
	it("sends nothing for a catering order", async () => {
		h.order = makeOrder({ is_catering: true });
		const out = await onTrigger(context("order.completed"));
		expect(out).toEqual([]);
		expect(h.emails).toHaveLength(0);
	});

	it("reports an error when the order carries no charge", async () => {
		h.order = makeOrder({ charges: [] });
		const out = await onTrigger(context("order.completed"));
		expect(h.emails).toHaveLength(0);
		expect(buildAlert({ franchiseId: 7, ...out[0] } as any)?.pageId).toBe("delivery-failed");
	});
});

describe("order.rescheduled", () => {
	const payload = {
		orderId: 42,
		oldTime: "2026-03-01T12:00:00.000Z",
		newTime: "2026-03-01T12:15:00.000Z",
	};

	it("emails the customer only — no staff email, and never a text", async () => {
		const out = await onTrigger(context("order.rescheduled", payload));

		expect(h.emails).toHaveLength(1);
		expect(h.emails[0].subject).toBe("Order Time Updated");
		expect(h.emails[0].recipients).toEqual([{ email: "sam@example.com", channels: ["email"] }]);
		expect(h.texts).toHaveLength(0);
		expect(h.subscribersCalls).toEqual([]);
		expect(out[0].skillData.staffRecipients).toBeUndefined();
	});

	it("gives the email a userId-less order link", async () => {
		await onTrigger(context("order.rescheduled", payload));
		expect(h.rescheduledUrls[0]).toMatch(/^https:\/\/mockrestaurant\.test\/order\/42\?token=/);
		expect(h.tokenCalls).toEqual([{ purpose: "order_access", data: { orderId: 42 } }]);
	});

	it("sends nothing when the order has no customer email", async () => {
		h.order = makeOrder({ customer: { ...makeOrder().customer, email: undefined } as any });
		const out = await onTrigger(context("order.rescheduled", payload));
		expect(h.emails).toHaveLength(0);
		expect(out[0].skillData.sent).toEqual([]);
	});

	it("still emails for a legacy-site franchise, just without the order link", async () => {
		h.franchise = { franchise_id: 1, name: "Amigos Street Tacos", site_url: "https://amigosstreettacos.net" };
		await onTrigger({ ...context("order.rescheduled", payload), franchiseId: 1 });
		expect(h.emails).toHaveLength(1);
		expect(h.rescheduledUrls).toEqual([undefined]);
	});
});

describe("alerting", () => {
	it("returns null when everything sent", async () => {
		const out = await onTrigger(context("order.catering.requested"));
		expect(buildAlert({ franchiseId: 7, ...out[0] } as any)).toBeNull();
	});

	it("raises no-recipients when nobody is subscribed at the location", async () => {
		h.subscribers = [];
		const out = await onTrigger(context("order.catering.requested"));
		expect(h.emails[0].recipients).toEqual([]);
		const alert = buildAlert({ franchiseId: 7, ...out[0] } as any);
		expect(alert?.pageId).toBe("no-recipients");
		expect(out[0].severity).toBe("warning");
	});

	it("raises delivery-failed naming the transport failure", async () => {
		h.smsResult = { sent: [], errors: ["+15551234567: 21610 unsubscribed"] };
		const out = await onTrigger(context("order.catering.requested"));
		const alert = buildAlert({ franchiseId: 7, ...out[0] } as any);
		expect(alert?.pageId).toBe("delivery-failed");
		expect(alert?.body).toContain("21610 unsubscribed");
		expect(out[0].severity).toBe("critical");
	});

	// A failure outranks an empty recipient list: the alert must name what broke.
	it("prefers delivery-failed over no-recipients", async () => {
		h.subscribers = [];
		h.emailResult = { sent: [], errors: ["resend exploded"] };
		const out = await onTrigger(context("order.catering.requested"));
		expect(buildAlert({ franchiseId: 7, ...out[0] } as any)?.pageId).toBe("delivery-failed");
	});
});

describe("guards", () => {
	it("ignores a cron invocation", async () => {
		expect(
			await onTrigger({ ...context("order.completed"), invokedBy: { type: "cron" } }),
		).toEqual([]);
		expect(h.emails).toHaveLength(0);
	});

	it("ignores an event with no orderId", async () => {
		expect(await onTrigger(context("order.completed", {}))).toEqual([]);
	});

	it("reports a missing order rather than throwing", async () => {
		h.order = null;
		const out = await onTrigger(context("order.catering.requested"));
		expect(buildAlert({ franchiseId: 7, ...out[0] } as any)?.body).toContain("not found");
	});
});

// The replay path re-runs a whole flow to fix a lost staff notification, so the customer's
// half must stay put — they already have their copy, and a second one is worse than the gap.
describe("staffOnly", () => {
	const customerMail = () =>
		h.emails.filter((e) => e.recipients.some((r: any) => r.email === "sam@example.com"));

	it.each(["order.catering.requested", "order.catering.confirmed"])(
		"%s still mails staff but not the customer",
		async (eventName) => {
			await onTrigger(context(eventName, { orderId: 42, staffOnly: true }));

			expect(h.emails).toHaveLength(1);
			expect(h.emails[0].recipients).toBe(staff);
			expect(customerMail()).toEqual([]);
			expect(h.texts).toHaveLength(1);
		},
	);

	it("logs no confirmation_email_sent when the customer half is held back", async () => {
		await onTrigger(context("order.catering.confirmed", { orderId: 42, staffOnly: true }));
		expect(h.logged).toEqual([]);
	});

	// order.completed is a customer receipt and nothing else, so there is no staff half to
	// salvage — it must send nothing rather than fall through to the receipt.
	it("order.completed sends nothing at all", async () => {
		h.order = makeOrder({ is_catering: false } as any);
		expect(await onTrigger(context("order.completed", { orderId: 42, staffOnly: true }))).toEqual([]);
		expect(h.emails).toHaveLength(0);
	});

	// Absent on every real event, so a normal fan-out must be untouched by all of the above.
	it("a normal run is unaffected", async () => {
		await onTrigger(context("order.catering.requested"));
		expect(customerMail()).toHaveLength(1);
	});
});
