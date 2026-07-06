import type { TableColumn } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import { OutboundMessage } from "@zorgo/universal/messagingSchemas";
import { Order, MessageResult } from "@zorgo/universal/interfaces";



const promoMessagesQuery = `
WITH base AS (
	SELECT
		om.id AS outbound_message_id,
		om.customer_id,
		COALESCE(c.first_name, '') AS first_name,
		COALESCE(c.last_name, '') AS last_name,
		c.email,
		c.phone_number,
		om.rendered_subject,
		om.rendered_text,
		om.status AS outbound_status,
		om.channel,
		om.strategy_id AS strategy_id_raw,
		om.sent_at,
		om.scheduled_for,
		om.recipient_address,
		su.slug,
		su.order_id,
		o.total AS order_value,
		o.time_placed AS order_time_placed,
		click_data.first_click_at
	FROM public.outbound_messages om
	LEFT JOIN public.customers c
		ON c.customer_id = om.customer_id::bigint
	LEFT JOIN public.shortened_urls su
		ON su.outbound_message_id = om.id
	LEFT JOIN public.orders o
		ON o.order_id = su.order_id
	LEFT JOIN LATERAL (
		SELECT MIN(i.created_at) AS first_click_at
		FROM public.events i
		WHERE i.event_name IN ('website.session_started', 'website.page_viewed', 'website.short_url_clicked')
		  AND i.franchise_id = om.franchise_id::text
		  AND (
			i.payload ->> 'landing_page' = '/s/' || su.slug
			OR i.payload ->> 'path' = '/s/' || su.slug
			OR (i.event_name = 'website.short_url_clicked' AND i.payload ->> 'slug' = su.slug)
		  )
		  AND i.created_at >= om.sent_at
		  AND i.created_at <= om.sent_at + interval '14 days'
	) AS click_data
		ON TRUE
	WHERE om.franchise_id = $1
	  AND om.status = 'sent'
	  AND om.sent_at IS NOT NULL
	  AND (
		COALESCE(array_length($2::bigint[], 1), 0) = 0
		OR om.location_id = ANY($2::bigint[])
	  )
	  AND om.sent_at >= $3::timestamptz
	  AND om.sent_at <= $4::timestamptz
	  AND ($5::text IS NULL OR om.strategy_id = $5::text)
),
normalized AS (
	SELECT
		customer_id,
		first_name,
		last_name,
		email,
		phone_number,
		rendered_subject,
		rendered_text,
		CASE
			WHEN order_id IS NOT NULL
				AND first_click_at IS NOT NULL
				AND order_time_placed IS NOT NULL
				AND order_time_placed >= first_click_at
			THEN 'ordered'
			WHEN first_click_at IS NOT NULL THEN 'clicked'
			ELSE 'ignored'
		END::text AS status,
		CASE
			WHEN order_id IS NOT NULL
				AND first_click_at IS NOT NULL
				AND order_time_placed IS NOT NULL
				AND order_time_placed >= first_click_at
			THEN order_value
			ELSE NULL
		END AS order_value,
		COALESCE(strategy_id_raw, '') AS strategy_id,
		sent_at,
		scheduled_for,
		recipient_address,
		COUNT(*) OVER ()::int AS total_rows
	FROM base
)
SELECT
	customer_id,
	first_name,
	last_name,
	email,
	phone_number,
	rendered_subject,
	rendered_text,
	strategy_id,
	sent_at,
	scheduled_for,
	recipient_address,
	status,
	order_value,
	total_rows
FROM normalized
ORDER BY sent_at DESC NULLS LAST
LIMIT $6
OFFSET $7;
`;

export const getPromoMessages: MetricHandler = async (params, pool) => {
	// type safety to not crash backend i guess
	const locationIds = params.locationId?.length
		? params.locationId.map(Number).filter(Number.isFinite)
		: [];
	const strategyId =
		typeof (params as { strategyId?: unknown }).strategyId === "string"
			? String((params as { strategyId?: string }).strategyId).trim()
			: null;

	const pageSize = params.pageSize ?? 100;
	const page = params.page ?? 1;
	const offset = (page - 1) * pageSize;
	const toIsoOrNull = (value: unknown): string | null => {
		if (value instanceof Date) return value.toISOString();
		return typeof value === "string" ? value : null;
	};

	const result = await pool.query<MessageResult>(promoMessagesQuery, [
		Number(params.franchiseId),
		locationIds,
		params.startDate,
		params.endDate,
		strategyId && strategyId.length > 0 ? strategyId : null,
		pageSize,
		offset,
	]);

	const rows = result.rows.map((row: MessageResult) => [
		// customer info; who it was sent to 
		row.customer_id ?? null,
		row.first_name ?? "",
		row.last_name ?? "",
		row.email ?? null,
		row.phone_number ?? null,

		// actual message content; what and where it sent
		row.rendered_subject ?? null,
		row.rendered_text ?? null,
		row.strategy_id ?? null,
		toIsoOrNull(row.sent_at),
		toIsoOrNull(row.scheduled_for),
		row.recipient_address ?? null,

		// interactivity; 
		row.status, // what the customer did
		row.order_value ?? null, // only if they ordered
	]);

	return {
		metricId: "promo_messages" as any,
		meta: {
			startDate: params.startDate,
			endDate: params.endDate,
			groupSize: params.groupSize,
		},
		result: {
			rows,
			totalRows: result.rows.length,
			kind: "table",
			columns: [
				{ key: "customer_id", label: "Customer ID", dataType: "integer" },
				{ key: "first_name", label: "First Name", dataType: "string" },
				{ key: "last_name", label: "Last Name", dataType: "string" },
				{ key: "email", label: "Email", dataType: "string" },
				{ key: "phone", label: "Phone", dataType: "string" },
				{ key: "rendered_subject", label: "Subject", dataType: "string" },
				{ key: "rendered_text", label: "Message", dataType: "string" },
				{ key: "strategy_id", label: "Strategy ID", dataType: "integer" },
				{ key: "sent_at", label: "Sent At", dataType: "date" },
				{ key: "scheduled_for", label: "Scheduled For", dataType: "date" },
				{ key: "recipient_address", label: "Recipient Address", dataType: "string" },
				{ key: "status", label: "Status", dataType: "string" },
				{ key: "order_value", label: "Order Value", dataType: "currency" },
			],
		},
	};
};
