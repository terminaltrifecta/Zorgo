import express from "express";
import {
	getBoss,
	MessagingQueues as Queues,
	JOB_SINGLETON_SECONDS,
	getSubscribedCustomerIds,
	type OutboundSmsJob,
} from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";
import { getLocationAffinity } from "@zorgo/backend/messaging/services/personalization";

const TEST_CUSTOMER_IDS = [85, 93] as const; // Casey & Gio for live Twilio verification

const router = express.Router();

/**
 * POST /dev/send-test-sms?franchiseId=1
 *
 * Dev-only: enqueues live (non–dry-run) SMS for two test customers only,
 * with startAfter: now so messages send immediately regardless of send window.
 * Use this to verify Twilio and the order link in one go.
 */
router.post("/", async (req, res) => {
	try {
		const franchiseId = Number(req.query.franchiseId) || 1;
		const strategyId = String(req.query.strategyId ?? "routineRescuer");

		// 1. Create a one-off run so test sends share the new model.
		const { data: run, error: runError } = await supabase
			.from("personal_marketer_runs")
			.insert([
				{
					franchise_id: franchiseId,
					source: "manual",
					status: "fanout_running",
					requested_strategy_id: strategyId,
					dry_run: false,
				},
			])
			.select("*")
			.single();

		if (runError || !run) {
			res.status(500).json({
				ok: false,
				error: "Failed to create test run",
				details: runError?.message,
			});
			return;
		}

		// 2. Fetch test customers with phone numbers, then filter through sms consent
		const { data: customers, error: custError } = await supabase
			.from("customers")
			.select("customer_id, phone_number, first_name")
			.in("customer_id", [...TEST_CUSTOMER_IDS])
			.not("phone_number", "is", null);

		if (custError || !customers?.length) {
			res.status(500).json({
				ok: false,
				error: "Could not load test customers (85, 93)",
				details: custError?.message,
			});
			return;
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
		for (const c of customers) {
			if (!subscribedIds.has(Number(c.customer_id))) continue;

			// calculate their fave location
			const locationId = await getLocationAffinity(
				Number(c.customer_id),
				franchiseId,
			);

			const job: OutboundSmsJob = {
				runId: run.id,
				franchiseId,
				customerId: Number(c.customer_id),
				phoneNumber: String(c.phone_number),
				firstName:
					typeof c.first_name === "string" && c.first_name.trim()
						? c.first_name.trim()
						: null,
				locationId,
				strategyId,
				promotionId: null,
				sendAfterTime: now.toISOString(),
				dryRun: false,
				channel: "sms",
			};

			await boss.send(Queues.OUTBOUND_SMS, job, {
				startAfter: now,
				singletonKey: `${run.id}:${c.customer_id}`,
				singletonSeconds: JOB_SINGLETON_SECONDS,
			});
			enqueued++;
		}

		res.status(201).json({
			ok: true,
			runId: run.id,
			enqueued,
			message:
				enqueued > 0
					? "SMS jobs enqueued for now. Workers will send shortly; check Twilio and click the link."
					: "No jobs enqueued (test customers are not subscribed to SMS marketing).",
		});
	} catch (err: any) {
		console.error("[DEV_SEND_TEST_SMS] Error:", err);
		res.status(500).json({
			ok: false,
			error: "Send test SMS failed",
			details: err?.message ?? String(err),
		});
	}
});

export default router;
