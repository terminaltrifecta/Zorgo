/**
 * Replays a failed/stuck outbound integration sync (e.g. Square) for one order —
 * same enqueue path as the order.paid event, so it's a no-op if the order
 * already synced. For use over `railway ssh` when there's a bad sync to retry
 * and no portal login handy.
 *
 *   pnpm retry:sync 8162
 */
import "dotenv/config";
import { mirrorOrder } from "@zorgo/backend/integrations/outbound";
import { startBoss, stopBoss } from "@zorgo/backend/messaging";

const orderId = Number(process.argv[2]);
if (!orderId) {
	console.error("usage: pnpm retry:sync <orderId>");
	process.exit(1);
}

await startBoss();
await mirrorOrder(orderId);
// mirrorOrder enqueues on a floating promise by design; give it a beat before closing the pool.
await new Promise((r) => setTimeout(r, 2000));
await stopBoss();

console.log(`Enqueued retry for order ${orderId}.`);
process.exit(0);
