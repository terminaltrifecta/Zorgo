import { render } from "@react-email/render";
import { Hono } from "hono";
import {
	customerDisplayName,
	emailFrom,
	emailSubject,
	fetchFranchiseBranding,
	sendNotificationEmail,
	subscribersForCategory,
} from "@zorgo/backend";
import { getFranchiseFeatureConfig, resolveContactSlot } from "@zorgo/universal/franchiseFeatureConfigs";
import { supabase, resend } from "../../../lib/clients";
import { CONTACT_FORM_EMAIL_NAMES, ContactFormEmail } from "./emails/contact-form";
import { EMAIL_NAME as FOOD_TRUCK_EMAIL_NAME, FoodTruckQuoteEmail } from "./emails/food-truck-quote";
import { isValidFoodTruckQuoteBody, previewQuoteFromQuery } from "./quote/preview";
import { UnknownAddOnError, getQuotePricing } from "./quote/pricing";
import { isUploadedFile, normalizeContactCategory, normalizeFormField } from "./utils";
import { log } from "../../server";
import type { AppEnv } from "../../middleware/auth";

const app = new Hono<AppEnv>();

function franchiseId(c: { req: { param: (name: string) => string | undefined } }): number | null {
	const id = Number(c.req.param("franchiseId"));
	return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Every quote surface needs the same two things: the franchise's branding and its
 * food_truck price catalog. A franchise with no food_truck config row cannot be
 * quoted at all — that used to be impossible to express, because the prices were
 * module constants that existed for everyone.
 */
async function quoteContext(fid: number) {
	const [branding, config] = await Promise.all([
		fetchFranchiseBranding(fid, supabase),
		getFranchiseFeatureConfig(fid, "food_truck", supabase),
	]);
	return { ...branding, config };
}

/**
 * An unknown add-on key is a 400 on every quote surface, not a 500 on some of
 * them. Returning the error instead of throwing keeps that rule in one place.
 */
function priceQuote(
	quote: Parameters<typeof getQuotePricing>[0],
	config: Parameters<typeof getQuotePricing>[1],
): { pricing: ReturnType<typeof getQuotePricing> } | { error: string } {
	try {
		return { pricing: getQuotePricing(quote, config) };
	} catch (err) {
		if (err instanceof UnknownAddOnError) return { error: err.message };
		throw err;
	}
}

// Contact form — accepts multipart/form-data with optional file attachments
app.post("/:franchiseId", async (c) => {
	const fid = franchiseId(c);
	if (!fid) return c.json({ error: "Invalid franchiseId" }, 400);

	const body = await c.req.parseBody({ all: true });

	const firstName = String(body["firstName"] ?? "");
	const lastName = String(body["lastName"] ?? "");
	const email = String(body["email"] ?? "");
	const phone = String(body["phone"] ?? "");
	const subject = String(body["subject"] ?? "");
	const message = String(body["message"] ?? "");
	const category = normalizeContactCategory(body["category"]);
	const location = normalizeFormField(body["location"]) || undefined;

	const [{ franchiseName, branding }, contactConfig] = await Promise.all([
		fetchFranchiseBranding(fid, supabase),
		getFranchiseFeatureConfig(fid, "contact", supabase),
	]);

	const slot = resolveContactSlot(category, contactConfig);
	if (!slot) return c.json({ error: `Contact category "${category}" is disabled for this franchise` }, 404);

	const recipients = await subscribersForCategory(category, fid, supabase);
	if (recipients.length === 0) {
		log.error({ franchiseId: fid, category }, "[contact] No recipient subscribed to this category");
		return c.json({ error: "This form is not currently accepting submissions" }, 500);
	}

	const rawFiles = body["files"];
	const fileList = Array.isArray(rawFiles) ? rawFiles : rawFiles ? [rawFiles] : [];
	const attachments = await Promise.all(
		fileList
			.filter(isUploadedFile)
			.map(async (f) => ({
				filename: f.name,
				content: Buffer.from(await f.arrayBuffer()),
			})),
	);

	const html = await render(
		ContactFormEmail({ franchiseName, primaryColor: branding.primary, category, firstName, lastName, email, phone, subject, message, location }),
	);

	const sent = await sendNotificationEmail({
		recipients,
		subject: emailSubject({
			audience: "staff",
			name: CONTACT_FORM_EMAIL_NAMES[category],
			customerName: customerDisplayName({ first_name: firstName, last_name: lastName }),
			location,
		}),
		html,
		attachments,
		resend,
		from: emailFrom(franchiseName, "forms"),
	});

	if (sent.errors.length) return c.json({ error: sent.errors }, 500);
	return c.json({ success: true });
});

app.get("/:franchiseId/quote/preview", async (c) => {
	const fid = franchiseId(c);
	if (!fid) return c.json({ error: "Invalid franchiseId" }, 400);
	const { franchiseName, branding, config } = await quoteContext(fid);
	if (!config) return c.json({ error: "Food truck quotes are not enabled for this franchise" }, 404);
	const quote = previewQuoteFromQuery(c.req.query() as any);
	const priced = priceQuote(quote, config);
	if ("error" in priced) return c.json({ error: priced.error }, 400);
	return c.html(await render(FoodTruckQuoteEmail({ franchiseName, primaryColor: branding.primary, quote, pricing: priced.pricing })));
});

app.post("/:franchiseId/quote/preview", async (c) => {
	const fid = franchiseId(c);
	if (!fid) return c.json({ error: "Invalid franchiseId" }, 400);
	const body = await c.req.json();
	if (!isValidFoodTruckQuoteBody(body)) return c.json({ error: "Unsupported quote type" }, 400);
	const { franchiseName, branding, config } = await quoteContext(fid);
	if (!config) return c.json({ error: "Food truck quotes are not enabled for this franchise" }, 404);
	const priced = priceQuote(body, config);
	if ("error" in priced) return c.json({ error: priced.error }, 400);
	return c.html(await render(FoodTruckQuoteEmail({ franchiseName, primaryColor: branding.primary, quote: body, pricing: priced.pricing })));
});

app.post("/:franchiseId/quote", async (c) => {
	const fid = franchiseId(c);
	if (!fid) return c.json({ error: "Invalid franchiseId" }, 400);

	const body = await c.req.json();
	if (!isValidFoodTruckQuoteBody(body)) {
		log.error({ body }, "[contact/quote] Unsupported quote body");
		return c.json({ error: "Unsupported quote type" }, 400);
	}

	const [{ franchiseName, branding, config }, contactConfig] = await Promise.all([
		quoteContext(fid),
		getFranchiseFeatureConfig(fid, "contact", supabase),
	]);

	const slot = resolveContactSlot("food_truck", contactConfig);
	if (!slot || slot.kind !== "custom" || !config) {
		return c.json({ error: "Food truck quotes are not enabled for this franchise" }, 404);
	}

	// Priced here rather than trusting body.estimatedTotalCents — the client's
	// number is display only and always has been.
	const priced = priceQuote(body, config);
	if ("error" in priced) {
		log.error({ addOns: body.addOns, franchiseId: fid }, "[contact/quote] Unknown add-on");
		return c.json({ error: priced.error }, 400);
	}
	const { pricing } = priced;

	// The site hides its contact fields below the minimum, but that is a nudge in
	// a browser, not a rule. Enforced here so a hand-rolled POST can't book under it.
	if (!pricing.meetsMinimum) {
		return c.json(
			{
				error: "Quote is below the minimum booking fee",
				minimumBookingFeeCents: pricing.minimumBookingFeeCents,
				quotedTotalCents: pricing.rawTotalCents,
			},
			422,
		);
	}

	const html = await render(FoodTruckQuoteEmail({ franchiseName, primaryColor: branding.primary, quote: body, pricing }));

	const sent = await sendNotificationEmail({
		recipients: [{ email: slot.email, channels: ["email"] }],
		subject: emailSubject({
			audience: "staff",
			name: FOOD_TRUCK_EMAIL_NAME,
			customerName: customerDisplayName({ first_name: body.firstName, last_name: body.lastName }),
		}),
		html,
		resend,
		from: emailFrom(franchiseName, "forms"),
	});

	if (sent.errors.length) {
		log.error({ email: body.email, recipient: slot.email, errors: sent.errors }, "[contact/quote] Send failed");
		return c.json({ error: "Email send failed", details: sent.errors }, 500);
	}

	return c.json({ success: true });
});

export default app;
