import { Hono } from "hono";
import {
	getBoss,
	MessagingQueues as Queues,
	JOB_SINGLETON_SECONDS,
	getSubscribedCustomerIds,
	type OutboundSmsJob,
} from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";
import { getLocationAffinity } from "@zorgo/backend/messaging/services/personalization";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const TEST_CUSTOMER_IDS = [85, 93] as const;

const app = new Hono<AppEnv>();

// Dev-only: enqueues live SMS for two test customers only
app.post("/", async (c) => {
	const franchiseId = Number(c.req.query("franchiseId")) || 1;
	const strategyId = String(c.req.query("strategyId") ?? "routineRescuer");

	const { data: run, error: runError } = await supabase
		.from("personal_marketer_runs")
		.insert([{
			franchise_id: franchiseId,
			source: "manual",
			status: "fanout_running",
			requested_strategy_id: strategyId,
			dry_run: false,
		}])
		.select("*")
		.single();

	if (runError || !run) {
		return c.json({ ok: false, error: "Failed to create test run", details: runError?.message }, 500);
	}

	const { data: customers, error: custError } = await supabase
		.from("customers")
		.select("customer_id, phone_number, first_name")
		.in("customer_id", [...TEST_CUSTOMER_IDS])
		.not("phone_number", "is", null);

	if (custError || !customers?.length) {
		return c.json({ ok: false, error: "Could not load test customers (85, 93)", details: custError?.message }, 500);
	}

	const now = new Date();
	const boss = await getBoss();
	const subscribedIds = await getSubscribedCustomerIds({
		franchiseId,
		channel: "sms",
		customerIds: customers.map((customer) => Number(customer.customer_id)),
		supabaseClient: supabase,
	});

	let enqueued = 0;
	for (const cust of customers) {
		if (!subscribedIds.has(Number(cust.customer_id))) continue;

		const locationId = await getLocationAffinity(Number(cust.customer_id), franchiseId);

		const job: OutboundSmsJob = {
			runId: run.id,
			franchiseId,
			customerId: Number(cust.customer_id),
			phoneNumber: String(cust.phone_number),
			firstName: typeof cust.first_name === "string" && cust.first_name.trim() ? cust.first_name.trim() : null,
			locationId,
			strategyId,
			promotionId: null,
			sendAfterTime: now.toISOString(),
			dryRun: false,
			channel: "sms",
		};

		await boss.send(Queues.OUTBOUND_SMS, job, {
			startAfter: now,
			singletonKey: `${run.id}:${cust.customer_id}`,
			singletonSeconds: JOB_SINGLETON_SECONDS,
		});
		enqueued++;
	}

	return c.json({
		ok: true,
		runId: run.id,
		enqueued,
		message:
			enqueued > 0
				? "SMS jobs enqueued for now. Workers will send shortly."
				: "No jobs enqueued (test customers are not subscribed to SMS marketing).",
	}, 201);
});

export default app;
