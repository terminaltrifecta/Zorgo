import type { MetricTableColumn } from "@zorgo/universal/schemas";
import type { MetricHandler } from "../types";
import type { OutboundMessageSchema } from "@zorgo/universal/messagingSchemas";


const tableQuery = `
	SELECT
		(j.data->>'customerId')::int AS customer_id,
		COALESCE(c.first_name, '') AS customer_first_name,
		COALESCE(c.last_name, '') AS customer_last_name,
		COALESCE(pm.messages_received_prior, 0)::int AS messages_recieved_prior,
		j.start_after AS message_queued_to_send,
		j.created_on AS date_created,
		COALESCE(j.data->>'strategyId', '') AS strategy_id,
		CASE COALESCE(j.data->>'strategyId', '')
			WHEN 'habitBuilder' THEN 'Habit Builder'
			WHEN 'routineRescuer' THEN 'Routine Rescuer'
			ELSE COALESCE(j.data->>'strategyId', 'Unknown')
		END AS strategy_name
	FROM pgboss.job j
	LEFT JOIN customers c
		ON c.customer_id = (j.data->>'customerId')::int
	LEFT JOIN LATERAL (
		SELECT COUNT(*) AS messages_received_prior
		FROM outbound_messages om
		WHERE om.customer_id = (j.data->>'customerId')::int
		  AND om.franchise_id = (j.data->>'franchiseId')::int
		  AND om.channel = 'sms'
		  AND om.status IN ('sent', 'dry_run')
		  AND om.sent_at IS NOT NULL
		  AND om.sent_at < j.start_after
	) pm ON true
	WHERE j.name = 'outbound-sms'
	  AND j.state IN ('created', 'retry')
	  AND (j.data->>'franchiseId')::int = $1
	  AND (
		COALESCE(array_length($2::int[], 1), 0) = 0
		OR (j.data->>'locationId')::int = ANY($2::int[])
	  )
	  AND j.start_after >= $3::timestamptz
	  AND j.start_after <= $4::timestamptz
	  AND ($5::text IS NULL OR j.data->>'strategyId' = $5::text)
	ORDER BY j.start_after ASC;
`;

export const getPromoMessages: MetricHandler = async (params, pool) => {
    const locationIds = params.locationId?.length
        ? params.locationId.map(Number).filter(Number.isFinite)
        : [];
    const strategyId =
        typeof (params as { strategyId?: unknown }).strategyId === "string"
            ? String((params as { strategyId?: string }).strategyId).trim()
            : null;

    const result = await pool.query<typeof OutboundMessageSchema>(tableQuery, [
        Number(params.franchiseId),
        locationIds,
        params.startDate,
        params.endDate,
        strategyId && strategyId.length > 0 ? strategyId : null,
    ]);

    const columns: MetricTableColumn[] = [
        { key: "customer_first_name", label: "First Name", dataType: "string" },
        { key: "customer_last_name", label: "Last Name", dataType: "string" },
        {
            key: "messages_recieved_prior",
            label: "Messages Received Prior",
            dataType: "integer",
        },
        {
            key: "message_queued_to_send",
            label: "Queued Send Time",
            dataType: "date",
        },
        { key: "date_created", label: "Date Created", dataType: "date" },
        { key: "strategy_id", label: "Strategy ID", dataType: "string" },
        { key: "strategy_name", label: "Strategy", dataType: "string" },
    ];

    const rows = result.rows.map((row) => [
        row.customer_first_name ?? "",
        row.customer_last_name ?? "",
        Number(row.messages_recieved_prior) || 0,
        row.message_queued_to_send instanceof Date
            ? row.message_queued_to_send.toISOString()
            : new Date(row.message_queued_to_send).toISOString(),
        row.date_created instanceof Date
            ? row.date_created.toISOString()
            : new Date(row.date_created).toISOString(),
        row.strategy_id ?? "",
        row.strategy_name ?? "",
    ]);
    console.log("promo message", row);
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
            totalRows: result.rowCount ?? rows.length,
        },
    };
};