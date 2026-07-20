// Event schemas use either casing (order.ts uses orderId, device.ts uses order_id) —
// this is the one place that lifts it onto the per-event order_id column.
export function extractOrderId(payload: Record<string, unknown>): number | null {
	return (payload.orderId as number | undefined) ?? (payload.order_id as number | undefined) ?? null;
}
