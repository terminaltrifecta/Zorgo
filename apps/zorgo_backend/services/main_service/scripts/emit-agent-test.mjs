import "dotenv/config";
import { startBoss, stopBoss, emitAgentEvent } from "@zorgo/backend/messaging";

const franchiseId = Number(process.argv[2]);
if (!franchiseId) {
	console.error("usage: pnpm emit:agent-test <franchiseId>");
	process.exit(1);
}

await startBoss();

await emitAgentEvent({
	eventName: "agent.test",
	franchiseId,
	payload: { at: new Date().toISOString() },
});

await stopBoss();

console.log(`[emit-agent-test] enqueued agent.test for franchise ${franchiseId}`);
