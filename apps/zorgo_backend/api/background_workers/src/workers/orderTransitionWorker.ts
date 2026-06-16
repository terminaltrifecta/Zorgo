import { z } from "zod";
import type { Job } from "pg-boss";
import { getBoss, MessagingQueues } from "@zorgo/backend/messaging";
import { ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import { supabase } from "../lib/supabase";

const OrderTransitionJobSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("confirmed_to_preparing"), orderId: z.number() }),
]);

type OrderTransitionJob = z.infer<typeof OrderTransitionJobSchema>;

export async function registerOrderTransitionWorker() {
	const boss = await getBoss();

	await boss.work<OrderTransitionJob>(
		MessagingQueues.SCHEDULED_ORDER_TRANSITION,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				const payload = OrderTransitionJobSchema.parse(job.data);
				await handleOrderTransition(payload);
			}
		},
	);
}

async function handleOrderTransition(payload: OrderTransitionJob) {
	if (payload.type === "confirmed_to_preparing") {
		await supabase
			.from("orders")
			.update({ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING })
			.eq("order_id", payload.orderId)
			.throwOnError();

		console.log(`[ORDER_TRANSITION] Order ${payload.orderId} → PREPARING`);
	}
}
