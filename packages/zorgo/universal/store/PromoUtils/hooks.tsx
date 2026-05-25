
import { useMetric } from "../TelemetryStore";
import { MetricRequestParams } from "../TelemetryStore";
import { Promotion, Platforms, MessageResult } from "../../interfaces";
import { useMemo } from "react";

export function useGetOutboundMessages(
    franchiseId: number | undefined,
): { messages: MessageResult[], loading: boolean, error: string | undefined } {


    // dont recompute
    const [start, end] = useMemo(() => {
        const _end = new Date();
        const _start = new Date(_end.getTime() - 1000 * 60 * 60 * 24 * 365 * 5);
        return [_start.toISOString(), _end.toISOString()];
    }, []);


    // recompute on franchiseId change
    const request = useMemo<MetricRequestParams | null>(() => {
        if (!franchiseId) return null;
        return {
            metricId: "promo_messages",
            franchiseId,
            startDate: start,
            endDate: end,
            groupSize: "day",
            comparison: "none",
            timezone: "EST",
        } as MetricRequestParams;
    }, [franchiseId, start, end]);

    const { data, loading, error } = useMetric(request);

    // recompute on data change
    const messages = useMemo(() => {
        if (!data || data.result.kind !== "table") return [];
        const { columns, rows } = data.result;
        return rows.map((row) => {
            const keyedRow = Object.fromEntries(
                columns.map((col, idx) => [col.key, row[idx] ?? null]),
            ) as Record<string, unknown>;

            const statusValue = keyedRow.status;
            const status: MessageResult["status"] =
                statusValue === "ignored" ||
                    statusValue === "clicked" ||
                    statusValue === "ordered" ||
                    statusValue === "abandoned_cart" ||
                    statusValue === "error"
                    ? statusValue
                    : "error";

            return {
                customer_id:
                    typeof keyedRow.customer_id === "number"
                        ? keyedRow.customer_id
                        : null,
                first_name:
                    typeof keyedRow.first_name === "string" ? keyedRow.first_name : "",
                last_name:
                    typeof keyedRow.last_name === "string" ? keyedRow.last_name : "",
                email: typeof keyedRow.email === "string" ? keyedRow.email : null,
                phone_number: typeof keyedRow.phone_number === "string" ? keyedRow.phone_number : null,
                rendered_subject:
                    typeof keyedRow.rendered_subject === "string"
                        ? keyedRow.rendered_subject
                        : null,
                rendered_text:
                    typeof keyedRow.rendered_text === "string"
                        ? keyedRow.rendered_text
                        : null,
                strategy_id:
                    typeof keyedRow.strategy_id === "string"
                        ? keyedRow.strategy_id
                        : null,
                sent_at: typeof keyedRow.sent_at === "string" ? keyedRow.sent_at : null,
                scheduled_for:
                    typeof keyedRow.scheduled_for === "string"
                        ? keyedRow.scheduled_for
                        : null,
                recipient_address:
                    typeof keyedRow.recipient_address === "string"
                        ? keyedRow.recipient_address
                        : null,
                order_value:
                    typeof keyedRow.order_value === "number" ? keyedRow.order_value : null,
                status,
            } satisfies MessageResult;
        });
    }, [data]);
    return { messages, loading, error: error };

}