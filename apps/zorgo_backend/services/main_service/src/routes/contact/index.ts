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
import { normalizeContactCategory, normalizeFormField } from "./utils";
import { log } from "../../server";
import type { AppEnv } from "../../middleware/auth";

const app = new Hono<AppEnv>();

function franchiseId(c: { req: { param: (name: string) => string | undefined } }): number | null {
	const id = Number(c.req.param("franchiseId"));
	return Number.isInteger(id) && id > 0 ? id : null;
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
		getFranchiseFeatureConfig(fid, "contact"),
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
			.filter((f): f is File => f instanceof File)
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
	const { franchiseName, branding } = await fetchFranchiseBranding(fid, supabase);
	const quote = previewQuoteFromQuery(c.req.query() as any);
	return c.html(await render(FoodTruckQuoteEmail({ franchiseName, primaryColor: branding.primary, quote })));
});

app.post("/:franchiseId/quote/preview", async (c) => {
	const fid = franchiseId(c);
	if (!fid) return c.json({ error: "Invalid franchiseId" }, 400);
	const body = await c.req.json();
	if (!isValidFoodTruckQuoteBody(body)) return c.json({ error: "Unsupported quote type" }, 400);
	const { franchiseName, branding } = await fetchFranchiseBranding(fid, supabase);
	return c.html(await render(FoodTruckQuoteEmail({ franchiseName, primaryColor: branding.primary, quote: body })));
});

app.post("/:franchiseId/quote", async (c) => {
	const fid = franchiseId(c);
	if (!fid) return c.json({ error: "Invalid franchiseId" }, 400);

	const body = await c.req.json();
	if (!isValidFoodTruckQuoteBody(body)) {
		log.error({ body }, "[contact/quote] Unsupported quote body");
		return c.json({ error: "Unsupported quote type" }, 400);
	}

	const [{ franchiseName, branding }, contactConfig] = await Promise.all([
		fetchFranchiseBranding(fid, supabase),
		getFranchiseFeatureConfig(fid, "contact"),
	]);

	const slot = resolveContactSlot("food_truck", contactConfig);
	if (!slot || slot.kind !== "custom") {
		return c.json({ error: "Food truck quotes are not enabled for this franchise" }, 404);
	}

	const html = await render(FoodTruckQuoteEmail({ franchiseName, primaryColor: branding.primary, quote: body }));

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
