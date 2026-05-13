import { getBoss } from "../../messaging/queue/boss";
import { SCHEDULE_EXPIRE_PENDING_ORDERS } from "../config";
import { supabase } from "../../../lib/clients";

const EXPIRY_HOURS = 2;

export async function registerExpirePendingOrdersWorker() {
	const boss = await getBoss();
	await boss.createQueue(SCHEDULE_EXPIRE_PENDING_ORDERS);
	await boss.schedule(SCHEDULE_EXPIRE_PENDING_ORDERS, "0 * * * *", {});

	boss.work(SCHEDULE_EXPIRE_PENDING_ORDERS, async () => {
		const cutoff = new Date(Date.now() - EXPIRY_HOURS * 3600 * 1000).toISOString();

		const { data: candidates, error } = await supabase
			.from("orders")
			.select("order_id, charges(charge_status)")
			.eq("order_status", 1)
			.is("expired_at", null)
			.lt("time_placed", cutoff);
		if (error || !candidates?.length) return;

		const toExpire = candidates
			.filter((o: any) => !(o.charges ?? []).some((c: any) => Number(c.charge_status) === 1))
			.map((o: any) => o.order_id);
		if (toExpire.length === 0) return;

		const { error: updateError } = await supabase
			.from("orders")
			.update({ expired_at: new Date().toISOString() })
			.in("order_id", toExpire);
		if (updateError) {
			console.error("[INVENTORY] Failed to expire pending orders:", updateError);
			return;
		}
		console.log(`[INVENTORY] Expired ${toExpire.length} unpaid pending orders.`);
	});

	console.log("[INVENTORY] Expire-pending-orders worker registered (hourly).");
}
