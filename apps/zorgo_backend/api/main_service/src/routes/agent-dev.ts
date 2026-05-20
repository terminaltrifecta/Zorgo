import express from "express";

const router = express.Router();

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL;
const SECRET = process.env.ZORGO_INTERNAL_SERVICE_SECRET;

async function callAgentInternal(
	path: string,
	body: unknown,
): Promise<{ ok: boolean; status: number; data: unknown }> {
	if (!AGENT_SERVICE_URL || !SECRET) {
		return {
			ok: false,
			status: 503,
			data: { error: "Agent service not configured (AGENT_SERVICE_URL / ZORGO_INTERNAL_SERVICE_SECRET)" },
		};
	}
	try {
		const res = await fetch(`${AGENT_SERVICE_URL}${path}`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"X-Zorgo-Internal-Secret": SECRET,
			},
			body: JSON.stringify(body ?? {}),
		});
		const data = await res.json().catch(() => ({}));
		return { ok: res.ok, status: res.status, data };
	} catch (err: any) {
		return {
			ok: false,
			status: 502,
			data: { error: err?.message ?? "Failed to reach agent service" },
		};
	}
}

router.post("/run-trigger", async (req: any, res: any) => {
	const { skillId, franchiseId, locationId } = req.body ?? {};
	const result = await callAgentInternal("/internal/dev/run-trigger", {
		skillId,
		franchiseId,
		locationId,
	});
	return res.status(result.ok ? 200 : result.status).json(result.data);
});

router.post("/force-dispatch", async (req: any, res: any) => {
	const { skillId, franchiseId, locationId, severity, skillData } = req.body ?? {};
	const result = await callAgentInternal("/internal/dev/force-dispatch", {
		skillId,
		franchiseId,
		locationId,
		severity,
		skillData,
	});
	return res.status(result.ok ? 200 : result.status).json(result.data);
});

export default router;
