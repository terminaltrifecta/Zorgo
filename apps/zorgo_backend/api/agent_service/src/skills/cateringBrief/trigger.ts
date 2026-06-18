import { Resend } from "resend";
import { render } from "@react-email/render";
import { format } from "date-fns";
import { CateringBriefEmail, generateCateringOrderPdf } from "@zorgo/backend";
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
		getFranchiseFeatureConfig(supabase, franchiseId, "catering"),
		supabase
			.from("franchises")
			.select("franchise_id, name, design_id")
			.eq("franchise_id", franchiseId)
			.single(),
	]);

	const { data: branding } = franchise?.design_id
		? await supabase
				.from("franchise_branding")
				.select("primary_color")
				.eq("design_id", franchise.design_id)
				.maybeSingle()
		: { data: null };

	return {
		notificationEmail: cateringConfig?.notification_email ?? null,
		franchise,
		primaryColor: (branding?.primary_color as string | null) ?? "#000000",
	};
}

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	if (context.invokedBy.type === "cron") {
		return handleCronDigest(context);
	}
	return [];
}

async function handleCronDigest(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId, skillConfig } = context;

	const { notificationEmail, franchise, primaryColor } = await fetchFranchiseContext(supabase, franchiseId);

	if (!notificationEmail) {
		console.warn(
			`[CATERING_BRIEF] No notification_email for franchise ${franchiseId} — skipping digest`,
		);
		return [];
	}

	// Cadence skip logic: "daily" always sends, "weekly" only sends on the configured day
	const cadence = (skillConfig.cadence as string) ?? "daily";
	if (cadence === "weekly") {
		const dayOfWeek = (skillConfig.day_of_week as number) ?? 1; // 0=Sun, 1=Mon
		if (new Date().getDay() !== dayOfWeek) return [];
	}

	const windowDays = (skillConfig.window_days as number) ?? 7;
	const now = new Date();
	const windowEnd = new Date(now.getTime() + windowDays * 24 * 60 * 60 * 1000);

	const { data: upcomingRows } = await supabase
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

	if (!upcomingRows?.length) {
		console.log(
			`[CATERING_BRIEF] No upcoming catering orders for franchise ${franchiseId}`,
		);
		return [];
	}

	const orders = await Promise.all(
		upcomingRows.map((r: any) => getOrder(r.order_id as number, supabase)),
	) as Order[];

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

	const dateRange = `${format(now, "MMM d")} – ${format(windowEnd, "MMM d, yyyy")}`;

	const { error } = await resend.emails.send({
		from: `${franchise.name} via Zorgo <noreply@zorgotech.com>`,
		to: notificationEmail,
		subject: `Catering Brief — ${dateRange}`,
		html,
		attachments,
	});

	if (error) {
		console.error(
			`[CATERING_BRIEF] Failed to send digest to ${notificationEmail}:`,
			error,
		);
		return [];
	}

	console.log(
		`[CATERING_BRIEF] Sent digest with ${orders.length} order(s) to ${notificationEmail}`,
	);
	return [];
}
