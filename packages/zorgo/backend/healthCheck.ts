export interface HealthCheckDef {
	name: string;
	critical: boolean;
	check: () => Promise<void>;
}

interface CheckResult {
	ok: boolean;
	latencyMs: number;
	error?: string;
}

interface DownstreamResult extends CheckResult {
	detail?: Record<string, unknown>;
}

export interface HealthCheckResponse {
	status: "healthy" | "degraded" | "unhealthy";
	service: string;
	timestamp: string;
	environment: string;
	checks: Record<string, CheckResult>;
	downstream?: Record<string, DownstreamResult>;
}

const CHECK_TIMEOUT_MS = 5_000;
const DOWNSTREAM_TIMEOUT_MS = 2_000;

async function timedCheck(
	fn: () => Promise<void>,
	timeoutMs: number,
): Promise<CheckResult> {
	const start = Date.now();
	try {
		await Promise.race([
			fn(),
			new Promise<never>((_, reject) =>
				setTimeout(() => reject(new Error("timeout")), timeoutMs),
			),
		]);
		return { ok: true, latencyMs: Date.now() - start };
	} catch (err: any) {
		return {
			ok: false,
			latencyMs: Date.now() - start,
			error: err?.message ?? String(err),
		};
	}
}

/**
 * Runs all health checks concurrently with a per-check timeout.
 * Returns a structured response with the correct HTTP status code.
 */
export async function runHealthChecks(
	service: string,
	checks: HealthCheckDef[],
	downstreamUrls?: Record<string, string | undefined>,
): Promise<{ httpStatus: number; body: HealthCheckResponse }> {
	const results = await Promise.all(
		checks.map(async (c) => ({
			name: c.name,
			critical: c.critical,
			result: await timedCheck(c.check, CHECK_TIMEOUT_MS),
		})),
	);

	const checksMap: Record<string, CheckResult> = {};
	let anyCriticalFailed = false;
	let anyInfoFailed = false;

	for (const { name, critical, result } of results) {
		checksMap[name] = result;
		if (!result.ok) {
			if (critical) anyCriticalFailed = true;
			else anyInfoFailed = true;
		}
	}

	let downstreamMap: Record<string, DownstreamResult> | undefined;

	if (downstreamUrls && Object.keys(downstreamUrls).length > 0) {
		downstreamMap = {};
		const entries = Object.entries(downstreamUrls).filter(
			(e): e is [string, string] => !!e[1],
		);

		const downstreamResults = await Promise.all(
			entries.map(async ([name, url]) => {
				let detail: Record<string, unknown> | undefined;
				const result = await timedCheck(async () => {
					const ac = new AbortController();
					const timer = setTimeout(() => ac.abort(), DOWNSTREAM_TIMEOUT_MS);
					try {
						const resp = await fetch(`${url}/health`, {
							signal: ac.signal,
						});
						if (!resp.ok)
							throw new Error(`HTTP ${resp.status}`);
						detail = (await resp.json()) as Record<string, unknown>;
					} finally {
						clearTimeout(timer);
					}
				}, DOWNSTREAM_TIMEOUT_MS);

				return { name, result, detail };
			}),
		);

		for (const { name, result, detail } of downstreamResults) {
			downstreamMap[name] = { ...result, ...(detail ? { detail } : {}) };
			if (!result.ok) anyInfoFailed = true;
		}
	}

	const status: HealthCheckResponse["status"] = anyCriticalFailed
		? "unhealthy"
		: anyInfoFailed
			? "degraded"
			: "healthy";

	return {
		httpStatus: anyCriticalFailed ? 503 : 200,
		body: {
			status,
			service,
			timestamp: new Date().toISOString(),
			environment: process.env.NODE_ENV || "development",
			checks: checksMap,
			...(downstreamMap ? { downstream: downstreamMap } : {}),
		},
	};
}

/** Helper: checks that every listed env var is non-empty. */
export function checkEnvVars(...vars: string[]): () => Promise<void> {
	return async () => {
		const missing = vars.filter((v) => !process.env[v]);
		if (missing.length > 0)
			throw new Error(`missing: ${missing.join(", ")}`);
	};
}
