import type { Order, IntegrationProvider, IntegrationOrder } from "@zorgo/universal";

// Worker re-fetches the order for its state; the job only names what happened.
export interface IntegrationJob {
	provider: IntegrationProvider;
	event: "order.paid" | "order.cancelled";
	orderId: number;
}

// Adapters are pure — no DB, no crypto. The connection layer decrypts the token
// and passes it in.
export interface OrderIntegration {
	provider: IntegrationProvider;

	pushOrder(
		order: Order,
		accessToken: string,
		externalLocationId: string,
	): Promise<{ externalOrderId: string; externalVersion?: number }>;

	cancelOrder(mapping: IntegrationOrder, accessToken: string): Promise<void>;

	// null when the signature is bad or the event isn't one we act on.
	parseWebhook(
		req: Request,
	): Promise<{ externalOrderId: string; status: "completed" | "canceled" } | null>;
}
