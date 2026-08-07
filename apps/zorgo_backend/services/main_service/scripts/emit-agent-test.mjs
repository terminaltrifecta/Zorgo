import "dotenv/config";
import { startBoss, stopBoss } from "@zorgo/backend/messaging";
import { notifyZorgoEvent } from "../lib/notifyZorgoEvent.ts";

const franchiseId = Number(process.argv[2]);
if (!franchiseId) {
	console.error("usage: pnpm emit:agent-test <franchiseId>");
	process.exit(1);
}

await startBoss();

notifyZorgoEvent("agent.test", franchiseId, {
	at: new Date().toISOString(),
});

// notifyZorgoEvent is fire-and-forget by design; give the enqueue a beat before closing the pool.
await new Promise((resolve) => setTimeout(resolve, 1500));
await stopBoss();

console.log(`[emit-agent-test] enqueued agent.test for franchise ${franchiseId}`);
