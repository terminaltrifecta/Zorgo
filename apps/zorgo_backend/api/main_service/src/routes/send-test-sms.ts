import express from "express";
import {
	getBoss,
	MessagingQueues as Queues,
	JOB_SINGLETON_SECONDS,
	getSubscribedCustomerIds,
} from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";

const TEST_CUSTOMER_IDS = [85, 93] as const; // Casey & Gio for live Twilio verification

const router = express.Router();

/**
 * POST /dev/send-test-sms?franchiseId=1
 *
 * Dev-only: enqueues live (non–dry-run) SMS for two test customers only,
 * with startAfter: now so messages send immediately regardless of send window.
 * Use this to verify Twilio and the order link in one go.
 *
 * Requires: background_workers process (pnpm backend:dev:workers from repo root), Twilio config for franchise.
 */
router.post("/", async (req, res) => {
	if (process.env.NODE_ENV !== "development") {
		res.status(403).json({
			error: "This endpoint is only available in development mode",
		});
		return;
	}

	try {
		const franchiseId = Number(req.query.franchiseId) || 1;

		// 1. Create a test blast row (needed for create_sms_log / short URL)
		const { data: blast, error: blastError } = await supabase
			.from("message_blasts")
			.insert([
				{
					franchise_id: franchiseId,
					type: "manual",
					status: "created",
					target_group: "Regulars",
					promotion_id: null,
					dry_run: false,
				},
			])
			.select("*")
			.single();

		if (blastError || !blast) {
			res.status(500).json({
				ok: false,
				error: "Failed to create test blast",
				details: blastError?.message,
			});
			return;
		}

		// 2. Fetch test customers with phone numbers, then filter through sms consent
		const { data: customers, error: custError } = await supabase
			.from("customers")
			.select("customer_id, phone_number")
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
		let enqueued = 0;
		const subscribedIds = await getSubscribedCustomerIds({
			franchiseId,
			channel: "sms",
			customerIds: customers.map((customer) => Number(customer.customer_id)),
			supabaseClient: supabase,
		});

		for (const c of customers) {
			if (!subscribedIds.has(Number(c.customer_id))) {
				continue;
			}
			const phoneNumber = String(c.phone_number);
			await boss.send(
				Queues.INDIVIDUAL_SMS,
				{
					blastId: blast.id,
					franchiseId,
					customerId: c.customer_id,
					phoneNumber,
					promotionId: null,
					sendAfterISO: now.toISOString(),
					dryRun: false,
				},
				{
					startAfter: now,
					singletonKey: `${blast.id}:${c.customer_id}`,
					singletonSeconds: JOB_SINGLETON_SECONDS,
				},
			);
			enqueued++;
		}

		res.status(201).json({
			ok: true,
			blastId: blast.id,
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
