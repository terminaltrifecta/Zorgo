import { Hono } from "hono";
import { z } from "zod";
import { Pool } from "pg";
import { supabase } from "../../lib/clients";
import { isDeveloperEmail } from "@zorgo/universal/constants";
import {
	DiagnosticCommandPayloadSchema,
	DiagnosticCommandStatusSchema,
	DiagnosticCommandTypeSchema,
	DiagnosticRunReportSchema,
	type DiagnosticCommandType,
	type DiagnosticStepOutcome,
} from "@zorgo/universal/diagnosticSchemas";
import { log } from "../server";
import type { AppEnv, AppContext } from "../middleware/auth";

const app = new Hono<AppEnv>();

const FULL_DIAGNOSTIC_SEQUENCE: DiagnosticCommandType[] = [
	"send_test_order",
	"test_print_order",
	"test_reader_connectivity",
];
const STEP_TIMEOUT_MS: Record<DiagnosticCommandType, number> = {
	send_test_order: 45_000,
	test_print_order: 60_000,
	test_reader_connectivity: 45_000,
	open_cash_drawer: 20_000,
};

const createRunSchema = z
	.object({
		deviceId: z.coerce.number().int().positive(),
		mode: z.enum(["guided_full", "single"]).default("guided_full"),
		commandType: DiagnosticCommandTypeSchema.optional(),
		existingRunId: z.string().uuid().optional(),
	})
	.refine((value) => value.mode === "guided_full" || Boolean(value.commandType), {
		message: "commandType is required for single-command diagnostics",
		path: ["commandType"],
	});

const completeCommandSchema = z.object({
	status: DiagnosticCommandStatusSchema,
	result: z.record(z.string(), z.unknown()).default({}),
	errorMessage: z.string().optional(),
});

let pool: Pool | null = null;

function getPool(): Pool {
	if (!pool) {
		if (!process.env.POSTGRES_PASSWORD) throw new Error("POSTGRES_PASSWORD is not set");
		pool = new Pool({
			connectionString:
				"postgresql://postgres.dhnpoxorllfdobwftkyb:" +
				process.env.POSTGRES_PASSWORD +
				"@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
		});
	}
	return pool;
}

async function getAuthorizedDeveloper(c: AppContext) {
	const auth = c.get("auth");
	if (!auth || auth.type !== "dashboard" || !auth.userId) {
		throw new Error("Developer access required");
	}
	const { data: { user }, error } = await supabase.auth.admin.getUserById(auth.userId);
	if (error || !user?.email || !isDeveloperEmail(user.email)) {
		throw new Error("Developer access required");
	}
	return user;
}

function getAuthorizedDevice(c: AppContext) {
	const auth = c.get("auth");
	if (!auth || auth.type !== "device" || !auth.deviceId) {
		throw new Error("Device token required");
	}
	return { deviceId: auth.deviceId };
}

async function ensureDeveloperCanAccessDevice(deviceId: number, locationIds: number[]) {
	const { data: device, error } = await supabase
		.from("devices")
		.select("device_id, device_name, location_id, auth_user_id, app_source")
		.eq("device_id", deviceId)
		.eq("active", true)
		.maybeSingle();

	if (error || !device) throw new Error("Device not found");

	const accessibleLocationIds = new Set<number>();
	if (device.location_id != null) accessibleLocationIds.add(device.location_id);

	if (device.auth_user_id) {
		const { data: permissions, error: permissionsError } = await supabase
			.from("permissions")
			.select("location_id")
			.eq("user_id", device.auth_user_id)
			.eq("role", "device");
		if (permissionsError) throw new Error(`Failed to verify device access: ${permissionsError.message}`);
		for (const permission of permissions ?? []) {
			if (permission.location_id != null) accessibleLocationIds.add(permission.location_id);
		}
	}

	if (!locationIds.some((locationId) => accessibleLocationIds.has(locationId))) {
		throw new Error("Not authorized for this device");
	}

	return device;
}

async function insertCommand(input: {
	runId: string;
	deviceId: number;
	commandType: DiagnosticCommandType;
	payload?: Record<string, unknown>;
}) {
	const payload = DiagnosticCommandPayloadSchema.parse(input.payload ?? {});
	const { data, error } = await supabase
		.from("diagnostic_commands")
		.insert({
			diagnostic_run_id: input.runId,
			device_id: input.deviceId,
			command_type: input.commandType,
			payload,
		})
		.select("*")
		.single();

	if (error || !data) throw new Error(error?.message ?? "Failed to enqueue diagnostic command");
	return data;
}

async function markRunUpdated(runId: string, patch: Record<string, unknown>) {
	const { error } = await supabase
		.from("diagnostic_runs")
		.update({ ...patch, updated_at: new Date().toISOString() })
		.eq("run_id", runId);
	if (error) throw new Error(error.message);
}

type InteractionRow = { event_name: string; timestamp: string; content: Record<string, any> | null };

async function loadRunInteractions(runId: string): Promise<InteractionRow[]> {
	const query = `
		select event_name, timestamp, properties->'content' as content
		from public.interactions
		where coalesce(properties->'content'->>'diagnostic_run_id', '') = $1
		order by timestamp asc
	`;
	const result = await getPool().query(query, [runId]);
	return result.rows.map((row) => ({ event_name: row.event_name, timestamp: row.timestamp, content: row.content ?? null }));
}

function parseIso(value: string | null | undefined): number | null {
	if (!value) return null;
	const time = new Date(value).getTime();
	return Number.isFinite(time) ? time : null;
}

function getCommandTerminalOutcome(
	commandType: DiagnosticCommandType,
	commandStatus: string,
	startedAt: string | null,
	completedAt: string | null,
	nowMs: number,
	events: InteractionRow[],
	result: Record<string, any>,
): { outcome: DiagnosticStepOutcome; summary: string; details: Record<string, unknown>; timeoutAt: string | null } {
	const startedMs = parseIso(startedAt) ?? parseIso(completedAt) ?? nowMs;
	const timeoutAtMs = startedMs + STEP_TIMEOUT_MS[commandType];
	const timeoutAt = new Date(timeoutAtMs).toISOString();

	const afterStart = events.filter((event) => (parseIso(event.timestamp) ?? 0) >= startedMs);
	const signals = afterStart.filter((event) => event.event_name === "device_sync_signal" && event.content);
	const bySignalKey = (signalKey: string) => signals.filter((event) => event.content?.signal_key === signalKey);

	if (commandType === "send_test_order") {
		const submitSuccess = bySignalKey("order_submit_succeeded")[0];
		const submitFailure = bySignalKey("order_submit_failed")[0];
		const orderId = result.orderId ?? submitSuccess?.content?.details?.order_id ?? result.createdOrderId ?? null;
		const orderReceived = bySignalKey("order_received").find((event) =>
			orderId == null ? true : Number(event.content?.details?.order_id) === Number(orderId),
		);
		if (submitSuccess && orderReceived) return { outcome: "pass", summary: `Order ${orderId ?? "sent"} reached the target POS.`, details: { orderId }, timeoutAt };
		if (submitFailure || commandStatus === "failed") return { outcome: "fail", summary: "POS could not submit the diagnostic order.", details: { orderId, submitFailure: submitFailure?.content ?? null }, timeoutAt };
		if (nowMs >= timeoutAtMs && commandStatus !== "pending" && commandStatus !== "in_progress") return { outcome: "timeout", summary: "Order submit completed, but no matching order_received arrived in time.", details: { orderId }, timeoutAt };
		return { outcome: "running", summary: "Waiting for the order to arrive on the POS.", details: { orderId }, timeoutAt };
	}

	if (commandType === "test_print_order") {
		const queueStarted = bySignalKey("print_queue_called")[0];
		const queueProcessing = bySignalKey("print_queue_processing_started")[0];
		const printSuccess = bySignalKey("printer_job_succeeded")[0];
		const printFailure = bySignalKey("printer_job_failed")[0];
		const printTimeout = bySignalKey("printer_job_timed_out")[0];
		if (queueStarted && queueProcessing && printSuccess) return { outcome: "pass", summary: "Print queue advanced and at least one printer job succeeded.", details: {}, timeoutAt };
		if (printFailure || commandStatus === "failed") return { outcome: "fail", summary: "Printer job failed during the diagnostic window.", details: { failure: printFailure?.content ?? null }, timeoutAt };
		if (printTimeout || nowMs >= timeoutAtMs) return { outcome: "timeout", summary: "Print command was issued, but no printer success arrived in time.", details: { timeoutSignal: printTimeout?.content ?? null }, timeoutAt };
		return { outcome: "running", summary: "Waiting for printer queue activity and job completion.", details: {}, timeoutAt };
	}

	if (commandType === "test_reader_connectivity") {
		const readerSuccess = signals.find((event) => ["reader_connect_succeeded", "reader_auto_reconnect_succeeded"].includes(String(event.content?.signal_key)));
		const readerFailure = signals.find((event) => ["reader_discover_cycle_failed", "reader_connect_failed", "reader_reconnect_failed"].includes(String(event.content?.signal_key)));
		if (readerSuccess) return { outcome: "pass", summary: "Reader discovery/connectivity stayed healthy during the diagnostic window.", details: {}, timeoutAt };
		if (readerFailure || commandStatus === "failed") return { outcome: "fail", summary: "Reader connectivity diagnostic reported a failure.", details: { failure: readerFailure?.content ?? null }, timeoutAt };
		if (nowMs >= timeoutAtMs && commandStatus !== "pending") return { outcome: "timeout", summary: "Reader connectivity check did not produce a healthy completion in time.", details: {}, timeoutAt };
		return { outcome: "running", summary: "Waiting for reader connectivity signals.", details: {}, timeoutAt };
	}

	if (commandStatus === "failed") return { outcome: "fail", summary: "Cash drawer diagnostic failed.", details: {}, timeoutAt };
	if (nowMs >= timeoutAtMs && commandStatus !== "completed") return { outcome: "timeout", summary: "Cash drawer diagnostic timed out.", details: {}, timeoutAt };
	return {
		outcome: commandStatus === "completed" ? "pass" : "running",
		summary: commandStatus === "completed" ? "Cash drawer diagnostic completed." : "Waiting for cash drawer completion.",
		details: {},
		timeoutAt,
	};
}

async function maybeAdvanceGuidedRun(runId: string) {
	const { data: run, error: runError } = await supabase.from("diagnostic_runs").select("*").eq("run_id", runId).maybeSingle();
	if (runError || !run || run.run_type !== "guided_full") return;

	const { data: commands, error: commandsError } = await supabase.from("diagnostic_commands").select("*").eq("diagnostic_run_id", runId).order("created_at", { ascending: true });
	if (commandsError) throw new Error(commandsError.message);

	const currentIndex = commands.length - 1;
	if (currentIndex < 0) return;

	const interactions = await loadRunInteractions(runId);
	const nowMs = Date.now();
	const currentCommand = commands[currentIndex];
	const currentEvents = interactions.filter((event) => event.content?.diagnostic_command_id === currentCommand.command_id);
	const evaluation = getCommandTerminalOutcome(currentCommand.command_type, currentCommand.status, currentCommand.started_at, currentCommand.completed_at, nowMs, currentEvents, currentCommand.result ?? {});

	if (!["pass", "fail", "timeout"].includes(evaluation.outcome)) return;
	if (currentIndex === FULL_DIAGNOSTIC_SEQUENCE.length - 1) return;
	if (commands.length > currentIndex + 1) return;

	const nextType = FULL_DIAGNOSTIC_SEQUENCE[currentIndex + 1];
	const payload: Record<string, unknown> = {};
	if (nextType === "test_print_order") {
		const createdOrderId = currentCommand.result?.orderId ?? currentCommand.result?.createdOrderId;
		if (createdOrderId) payload.orderId = createdOrderId;
	}

	await insertCommand({ runId, deviceId: Number(run.device_id), commandType: nextType, payload });
}

async function buildRunReport(runId: string) {
	const { data: run, error: runError } = await supabase.from("diagnostic_runs").select("*, devices(device_name, app_source)").eq("run_id", runId).maybeSingle();
	if (runError || !run) throw new Error("Diagnostic run not found");

	const { data: commands, error: commandsError } = await supabase.from("diagnostic_commands").select("*").eq("diagnostic_run_id", runId).order("created_at", { ascending: true });
	if (commandsError) throw new Error(commandsError.message);

	const interactions = await loadRunInteractions(runId);
	const nowMs = Date.now();
	const steps = commands.map((command) => {
		const commandEvents = interactions.filter(
			(event) =>
				event.content?.diagnostic_command_id === command.command_id ||
				(!event.content?.diagnostic_command_id && command.command_type === "send_test_order" && event.event_name === "device_sync_signal" && Number(event.content?.details?.order_id) === Number(command.result?.orderId ?? -1)),
		);
		const evaluation = getCommandTerminalOutcome(command.command_type, command.status, command.started_at, command.completed_at, nowMs, commandEvents, command.result ?? {});
		return {
			commandId: command.command_id,
			commandType: command.command_type,
			commandStatus: command.status,
			outcome: evaluation.outcome,
			startedAt: command.started_at,
			completedAt: command.completed_at,
			timeoutAt: evaluation.timeoutAt,
			summary: evaluation.summary,
			details: { ...evaluation.details, commandResult: command.result ?? {}, errorMessage: command.error_message ?? null },
		};
	});

	const terminalSteps = steps.filter((step) => ["pass", "fail", "timeout"].includes(step.outcome));
	const expectedStepCount = run.run_type === "guided_full" ? FULL_DIAGNOSTIC_SEQUENCE.length : steps.length;
	const allTerminal = steps.length > 0 && terminalSteps.length === steps.length && steps.length >= expectedStepCount;
	const overallOutcome: DiagnosticStepOutcome = steps.some((step) => step.outcome === "fail")
		? "fail"
		: steps.some((step) => step.outcome === "timeout")
			? "timeout"
			: allTerminal
				? "pass"
				: steps.some((step) => step.outcome === "running") || (run.run_type === "guided_full" && steps.length < FULL_DIAGNOSTIC_SEQUENCE.length)
					? "running"
					: "pending";
	const runStatus = allTerminal ? "completed" : steps.some((step) => step.outcome === "running") ? "running" : "pending";

	if (run.status !== runStatus || run.overall_outcome !== overallOutcome) {
		await markRunUpdated(runId, { status: runStatus, overall_outcome: overallOutcome, completed_at: runStatus === "completed" ? new Date().toISOString() : null, report: { steps, overallOutcome } });
	}

	await maybeAdvanceGuidedRun(runId);

	return DiagnosticRunReportSchema.parse({
		runId: run.run_id,
		deviceId: run.device_id,
		deviceName: run.devices?.device_name ?? null,
		appSource: run.devices?.app_source ?? null,
		status: runStatus,
		overallOutcome,
		startedAt: run.started_at,
		completedAt: runStatus === "completed" ? run.completed_at ?? new Date().toISOString() : null,
		steps,
	});
}

app.post("/runs", async (c) => {
	try {
		const developer = await getAuthorizedDeveloper(c);
		const auth = c.get("auth");
		const body = createRunSchema.parse(await c.req.json());
		const device = await ensureDeveloperCanAccessDevice(body.deviceId, auth!.locationIds);

		if (body.existingRunId) {
			const command = await insertCommand({ runId: body.existingRunId, deviceId: body.deviceId, commandType: body.commandType! });
			await markRunUpdated(body.existingRunId, { status: "running", overall_outcome: "running" });
			return c.json({ runId: body.existingRunId, commandId: command.command_id });
		}

		const requestedCommands = body.mode === "guided_full" ? FULL_DIAGNOSTIC_SEQUENCE : [body.commandType!];

		const { data: run, error: runError } = await supabase
			.from("diagnostic_runs")
			.insert({
				device_id: body.deviceId,
				location_id: device.location_id ?? null,
				initiated_by_user_id: developer.id,
				run_type: body.mode,
				status: "running",
				overall_outcome: "running",
				requested_commands: requestedCommands,
				started_at: new Date().toISOString(),
			})
			.select("*")
			.single();

		if (runError || !run) throw new Error(runError?.message ?? "Failed to create diagnostic run");

		const firstCommand = await insertCommand({
			runId: run.run_id,
			deviceId: body.deviceId,
			commandType: requestedCommands[0],
			payload: requestedCommands[0] === "send_test_order" ? { orderTag: `diagnostic:${run.run_id}`, orderNote: "POS diagnostics order" } : {},
		});

		return c.json({ runId: run.run_id, commandId: firstCommand.command_id });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to create diagnostic run" }, 400);
	}
});

app.get("/runs/:runId", async (c) => {
	try {
		await getAuthorizedDeveloper(c);
		const runId = z.string().uuid().parse(c.req.param("runId"));
		const report = await buildRunReport(runId);
		return c.json(report);
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to load diagnostic run" }, 400);
	}
});

app.post("/device/claim-next", async (c) => {
	try {
		const { deviceId } = getAuthorizedDevice(c);
		const { data: command, error } = await supabase
			.from("diagnostic_commands")
			.select("*")
			.eq("device_id", deviceId)
			.eq("status", "pending")
			.order("created_at", { ascending: true })
			.limit(1)
			.maybeSingle();

		if (error) throw new Error(error.message);
		if (!command) return c.json({ command: null });

		const now = new Date().toISOString();
		const { data: claimed, error: claimError } = await supabase
			.from("diagnostic_commands")
			.update({ status: "in_progress", started_at: now, updated_at: now })
			.eq("command_id", command.command_id)
			.eq("status", "pending")
			.select("*")
			.maybeSingle();

		if (claimError) throw new Error(claimError.message);
		return c.json({ command: claimed ?? null });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to claim diagnostic command" }, 400);
	}
});

app.post("/device/commands/:commandId/complete", async (c) => {
	try {
		const { deviceId } = getAuthorizedDevice(c);
		const commandId = z.string().uuid().parse(c.req.param("commandId"));
		const body = completeCommandSchema.parse(await c.req.json());
		const now = new Date().toISOString();

		const { data: command, error } = await supabase
			.from("diagnostic_commands")
			.update({ status: body.status, result: body.result, error_message: body.errorMessage ?? null, completed_at: now, updated_at: now })
			.eq("command_id", commandId)
			.eq("device_id", deviceId)
			.select("*")
			.maybeSingle();

		if (error || !command) throw new Error(error?.message ?? "Command not found");

		await buildRunReport(command.diagnostic_run_id);
		return c.json({ ok: true });
	} catch (error) {
		return c.json({ error: error instanceof Error ? error.message : "Failed to complete diagnostic command" }, 400);
	}
});

export default app;
