import type { JobWithMetadata, PgBoss } from "pg-boss";
import type { IntegrationProvider } from "../../universal/interfaces";
import { getBoss } from "../messaging";
import { createBackendSupabase } from "../supabase";
import { createBackendLog, integration } from "../log";
import * as square from "./square/adapter";

const supabase = createBackendSupabase("zorgo-integrations");
const log = createBackendLog("background_workers");

// The provider-independent contract every adapter implements (Clover/Toast slot
// in as new keys). A new action is one method here + one producer below.
interface IntegrationAdapter {
	mirror(orderId: number): Promise<{ externalId: string } | void>;
	retract(orderId: number): Promise<void>;
}
const registry: Record<IntegrationProvider, IntegrationAdapter> = { square };

// One queue for all outbound work; the action string is the message's identity,
// dispatched to a handler by name. One queue = one poller regardless of how many
// actions we add. Split an action onto its own queue only if it ever needs a
// different retry/concurrency profile.
export const INTEGRATION_OUTBOUND_QUEUE = "integration-outbound";
const RETRY_LIMIT = 3;

interface OutboundMessage {
	action: string;
	orderId: number;
	provider: IntegrationProvider;
}
type OutboundHandler = (msg: {
	orderId: number;
	provider: IntegrationProvider;
}) => Promise<{ externalId: string } | void>;

const handlers: Record<string, OutboundHandler> = {};

// Registers the handler and returns a producer that fans an order change out to
// every enabled provider. The author writes only the handler.
export function defineOutboundAction(
	action: string,
	handler: OutboundHandler,
): (orderId: number) => Promise<void> {
	handlers[action] = handler;
	return async (orderId) => {
		const providers = await enabledProvidersForOrder(orderId);
		console.log(`[INTEGRATION] ${action} order=${orderId} enabled=[${providers.join(",")}]`);
		if (!providers.length) return;
		const boss = await getBoss();
		await Promise.all(
			providers.map((provider) =>
				boss.send(
					INTEGRATION_OUTBOUND_QUEUE,
					{ action, orderId, provider } satisfies OutboundMessage,
					{ singletonKey: `${action}:${orderId}:${provider}`, retryLimit: RETRY_LIMIT, retryBackoff: true },
				),
			),
		);
		console.log(`[INTEGRATION] ${action} order=${orderId} enqueued → ${INTEGRATION_OUTBOUND_QUEUE}`);
	};
}

export const mirrorOrder = defineOutboundAction("mirror", ({ orderId, provider }) =>
	registry[provider].mirror(orderId),
);
export const retractOrder = defineOutboundAction("retract", ({ orderId, provider }) =>
	registry[provider].retract(orderId),
);

async function enabledProvidersForOrder(orderId: number): Promise<IntegrationProvider[]> {
	const { data: order } = await supabase.from("orders").select("location_id").eq("order_id", orderId).maybeSingle();
	if (!order) return [];
	const { data } = await supabase
		.from("location_integrations")
		.select("provider")
		.eq("location_id", order.location_id)
		.eq("enabled", true);
	return (data ?? []).map((r) => r.provider as IntegrationProvider);
}

// The single place both outbound events are emitted: pushed when a handler
// returns an external id, failed once retries are spent (then rethrow to retry).
async function runJob(job: JobWithMetadata<OutboundMessage>): Promise<void> {
	const { action, orderId, provider } = job.data;
	const attempt = job.retryCount ?? 0;
	console.log(`[INTEGRATION] processing ${action} order=${orderId} provider=${provider} attempt=${attempt}`);
	const handler = handlers[action];
	if (!handler) {
		console.error(`[INTEGRATION] no handler for action "${action}"`);
		return;
	}
	try {
		const result = await handler({ orderId, provider });
		if (result?.externalId) log.info(integration.pushed, { orderId, provider, externalId: result.externalId });
		console.log(`[INTEGRATION] ${action} order=${orderId} ok${result?.externalId ? ` external=${result.externalId}` : ""}`);
	} catch (err) {
		const reason = err instanceof Error ? err.message : String(err);
		console.error(`[INTEGRATION] ${action} order=${orderId} attempt=${attempt} FAILED: ${reason}`);
		if (attempt >= RETRY_LIMIT) log.error(integration.failed, { orderId, provider, reason }, err);
		throw err;
	}
}

export async function createIntegrationQueues(): Promise<void> {
	const boss = await getBoss();
	await boss.createQueue(INTEGRATION_OUTBOUND_QUEUE);
}

export async function registerIntegrationWorkers(): Promise<void> {
	const boss: PgBoss = await getBoss();
	await boss.createQueue(INTEGRATION_OUTBOUND_QUEUE);
	await boss.work<OutboundMessage>(
		INTEGRATION_OUTBOUND_QUEUE,
		{ includeMetadata: true },
		async (jobs: JobWithMetadata<OutboundMessage>[]) => {
			for (const job of jobs) await runJob(job);
		},
	);
	console.log(`[INTEGRATION] outbound worker registered (${INTEGRATION_OUTBOUND_QUEUE})`);
}
