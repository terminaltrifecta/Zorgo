import type { MetricTableColumn } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";

interface PromoMessageMetricRow {
    customer_id: number | null;
    first_name: string | null;
    last_name: string | null;
    message_content: string | null;
    status: "ignored" | "clicked" | "ordered" | "error";
    order_value: number | null;
    date_created_at: Date | string;
    date_sent_at: Date | string | null;
    promo_type: "text" | "email";
    strategy_id: number;
    strategy_name: string;
    total_rows: number;
}

const promoMessagesQuery = `
WITH base AS (
	SELECT
		om.id AS outbound_message_id,
		om.customer_id,
		COALESCE(c.first_name, '') AS first_name,
		COALESCE(c.last_name, '') AS last_name,
		COALESCE(om.rendered_text, om.rendered_subject, '') AS message_content,
		om.status AS outbound_status,
		om.channel,
		om.strategy_id AS strategy_id_raw,
		om.created_at AS date_created_at,
		om.sent_at AS date_sent_at,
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
		SELECT MIN(i.timestamp) AS first_click_at
		FROM public.interactions i
		WHERE i.event_name IN ('session_start', 'page_view')
		  AND i.franchise_id = om.franchise_id::text
		  AND (
			i.properties -> 'content' ->> 'landing_page' = '/s/' || su.slug
			OR i.properties -> 'content' ->> 'path' = '/s/' || su.slug
		  )
		  AND i.timestamp >= om.sent_at
		  AND i.timestamp <= om.sent_at + interval '14 days'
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
		message_content,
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
		date_created_at,
		date_sent_at,
		CASE WHEN channel = 'email' THEN 'email' ELSE 'text' END::text AS promo_type,
		CASE
			WHEN strategy_id_raw ~ '^[0-9]+$' THEN strategy_id_raw::int
			WHEN strategy_id_raw = 'habitBuilder' THEN 1
			WHEN strategy_id_raw = 'routineRescuer' THEN 2
			WHEN strategy_id_raw = 'promotionalBlast' THEN 3
			ELSE 0
		END AS strategy_id,
		CASE
			WHEN strategy_id_raw = 'habitBuilder' THEN 'Habit Builder'
			WHEN strategy_id_raw = 'routineRescuer' THEN 'Routine Rescuer'
			WHEN strategy_id_raw = 'promotionalBlast' THEN 'Promotional Blast'
			ELSE COALESCE(strategy_id_raw, 'Unknown')
		END AS strategy_name,
		COUNT(*) OVER ()::int AS total_rows
	FROM base
)
SELECT
	customer_id,
	first_name,
	last_name,
	message_content,
	status,
	order_value,
	date_created_at,
	date_sent_at,
	promo_type,
	strategy_id,
	strategy_name,
	total_rows
FROM normalized
ORDER BY date_sent_at DESC NULLS LAST, date_created_at DESC
LIMIT $6
OFFSET $7;
`;

export const getPromoMessages: MetricHandler = async (params, pool) => {
    const locationIds = params.locationId?.length
        ? params.locationId.map(Number).filter(Number.isFinite)
        : [];
    const strategyId =
        typeof (params as { strategyId?: unknown }).strategyId === "string"
            ? String((params as { strategyId?: string }).strategyId).trim()
            : null;
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 50;
    const offset = (page - 1) * pageSize;

    const result = await pool.query<PromoMessageMetricRow>(promoMessagesQuery, [
        Number(params.franchiseId),
        locationIds,
        params.startDate,
        params.endDate,
        strategyId && strategyId.length > 0 ? strategyId : null,
        pageSize,
        offset,
    ]);

    const columns: MetricTableColumn[] = [
        { key: "customer_id", label: "Customer ID", dataType: "integer" },
        { key: "first_name", label: "First Name", dataType: "string" },
        { key: "last_name", label: "Last Name", dataType: "string" },
        { key: "message_content", label: "Message", dataType: "string" },
        { key: "status", label: "Status", dataType: "string" },
        { key: "order_value", label: "Order Value", dataType: "currency" },
        { key: "date_created_at", label: "Date Created", dataType: "date" },
        { key: "date_sent_at", label: "Date Sent", dataType: "date" },
        { key: "promo_type", label: "Promo Type", dataType: "string" },
        { key: "strategy_id", label: "Strategy ID", dataType: "integer" },
        { key: "strategy_name", label: "Strategy", dataType: "string" },
    ];

    const rows = result.rows.map((row) => [
        row.customer_id ?? null,
        row.first_name ?? "",
        row.last_name ?? "",
        row.message_content ?? "",
        row.status,
        row.order_value ?? null,
        row.date_created_at instanceof Date
            ? row.date_created_at.toISOString()
            : new Date(row.date_created_at).toISOString(),
        row.date_sent_at
            ? row.date_sent_at instanceof Date
                ? row.date_sent_at.toISOString()
                : new Date(row.date_sent_at).toISOString()
            : null,
        row.promo_type,
        row.strategy_id,
        row.strategy_name,
    ]);

    return {
        metricId: "promo_messages" as any,
        meta: {
            startDate: params.startDate,
            endDate: params.endDate,
            groupSize: params.groupSize,
        },
        result: {
            kind: "table",
            columns,
            rows,
            totalRows: result.rows[0] ? Number(result.rows[0].total_rows) : 0,
        },
    };
};
