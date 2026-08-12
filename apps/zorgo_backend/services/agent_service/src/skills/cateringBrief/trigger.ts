import { Resend } from "resend";
import { render } from "@react-email/render";
import { formatInTimeZone } from "date-fns-tz";
import { CateringBriefEmail, generateCateringOrderPdf } from "@zorgo/backend";
import { LOCATION_ORDERING_TIMEZONE } from "@zorgo/universal/utils/locationOrderingAvailability";
import {
	type Order,
	getOrder,
	getOrderComponentBreakdown,
	getFranchiseFeatureConfig,
	ORDER_STORE_CONSTANTS,
} from "@zorgo/universal";
import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const triggerConfig: SkillTriggerConfig = {
	cron: "0 * * * *",
};

const resend = new Resend(process.env.RESEND_API_KEY);


async function fetchFranchiseContext(supabase: SupabaseClient, franchiseId: number) {
	const [cateringConfig, { data: franchise }] = await Promise.all([
		getFranchiseFeatureConfig(franchiseId, "catering"),
		supabase
			.from("franchises")
			.select("franchise_id, name, design_id")
			.eq("franchise_id", franchiseId)
			.single(),
	]);

	const { data: branding } = franchise?.design_id
		? await supabase
				.from("franchise_branding")
				.select("primary")
				.eq("design_id", franchise.design_id)
				.maybeSingle()
		: { data: null };

	// The weekly brief spans every location, so it only goes to franchise-wide
	// recipients (no per-location filter). Location-scoped recipients are handled
	// per-order in sendCateringOrderEmails.
	const recipientEmails = (cateringConfig?.notification_emails ?? [])
		.filter((r) => r.location_id == null)
		.map((r) => r.email);

	return {
		recipientEmails,
		franchise,
		primaryColor: (branding?.primary as string | null) ?? "#000000",
	};
}

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	return handleCronDigest(context);
}

async function handleCronDigest(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId, skillConfig } = context;

	const { recipientEmails, franchise, primaryColor } = await fetchFranchiseContext(supabase, franchiseId);

	if (!recipientEmails.length) {
		console.warn(
			`[CATERING_BRIEF] No franchise-wide notification recipients for franchise ${franchiseId} — skipping digest`,
		);
		return [];
	}

	const now = new Date();

	// Skip schedule checks when invoked via event (e.g. agent.test)
	if (context.invokedBy.type === "cron") {
		const sendHour = (skillConfig.send_hour as number) ?? 7;
		const dayOfWeek = (skillConfig.day_of_week as number) ?? 1; // 0=Sun, 1=Mon
		const etFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false, weekday: "short" });
		const parts = etFormatter.formatToParts(now);
		const etHour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
		const etDow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")?.value ?? "");
		if (etHour !== sendHour || etDow !== dayOfWeek) return [];
	}
	const windowEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

	const { data: upcomingRows, error: ordersError } = await supabase
		.from("orders")
		.select("order_id, locations!inner(franchise_id)")
		.eq("locations.franchise_id", franchiseId)
		.eq("is_catering", true)
		.in("order_status", [
			ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID,
			ORDER_STORE_CONSTANTS.ORDER_STATUS.PARTIALLY_PAID,
			ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING,
		])
		.gte("time_requested", now.toISOString())
		.lte("time_requested", windowEnd.toISOString())
		.order("time_requested", { ascending: true });

	if (ordersError) {
		console.error(`[CATERING_BRIEF] Orders query failed:`, ordersError);
		return [];
	}

	if (!upcomingRows?.length) {
		console.log(`[CATERING_BRIEF] No upcoming catering orders for franchise ${franchiseId}`);
		return [];
	}

	const orderResults = await Promise.all(
		upcomingRows.map((r: any) => getOrder(r.order_id as number, supabase)),
	);
	const orders = orderResults.filter((o): o is Order => o !== null);

	if (!franchise) {
		console.error(`[CATERING_BRIEF] Franchise ${franchiseId} not found`);
		return [];
	}

	const [html, ...pdfBuffers] = await Promise.all([
		render(
			CateringBriefEmail({
				franchiseName: franchise.name,
				primaryColor,
				windowStart: now,
				windowEnd,
				orders,
			}),
		),
		...orders.map((order) =>
			generateCateringOrderPdf(order, franchise, getOrderComponentBreakdown(order)),
		),
	]);

	const attachments = orders.map((order, i) => ({
		filename: `catering-order-${order.order_id}.pdf`,
		content: pdfBuffers[i],
	}));

	const dateRange = `${formatInTimeZone(now, LOCATION_ORDERING_TIMEZONE, "MMM d")} – ${formatInTimeZone(windowEnd, LOCATION_ORDERING_TIMEZONE, "MMM d, yyyy")}`;

	const { error } = await resend.emails.send({
		from: `${franchise.name} via Zorgo <noreply@zorgotech.com>`,
		to: recipientEmails,
		subject: `Catering Brief — ${dateRange}`,
		html,
		attachments,
	});

	if (error) {
		console.error(
			`[CATERING_BRIEF] Failed to send digest to ${recipientEmails.join(", ")}:`,
			error,
		);
		return [];
	}

	console.log(
		`[CATERING_BRIEF] Sent digest with ${orders.length} order(s) to ${recipientEmails.join(", ")}`,
	);
	return [];
}
