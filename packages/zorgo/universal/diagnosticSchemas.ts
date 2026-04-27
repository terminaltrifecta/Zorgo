import { z } from "zod";

export const DiagnosticCommandTypeSchema = z.enum([
	"send_test_order",
	"test_print_order",
	"test_reader_connectivity",
	"open_cash_drawer",
]);
export type DiagnosticCommandType = z.infer<typeof DiagnosticCommandTypeSchema>;

export const DiagnosticCommandStatusSchema = z.enum([
	"pending",
	"in_progress",
	"completed",
	"failed",
	"timed_out",
]);
export type DiagnosticCommandStatus = z.infer<
	typeof DiagnosticCommandStatusSchema
>;

export const DiagnosticRunStatusSchema = z.enum([
	"pending",
	"running",
	"completed",
	"failed",
]);
export type DiagnosticRunStatus = z.infer<typeof DiagnosticRunStatusSchema>;

export const DiagnosticStepOutcomeSchema = z.enum([
	"pending",
	"running",
	"pass",
	"fail",
	"timeout",
]);
export type DiagnosticStepOutcome = z.infer<
	typeof DiagnosticStepOutcomeSchema
>;

export const DiagnosticContextSchema = z.object({
	diagnostic_run_id: z.string().uuid(),
	diagnostic_command_id: z.string().uuid(),
	device_id: z.union([z.string(), z.number()]).optional(),
	command_type: DiagnosticCommandTypeSchema.optional(),
});
export type DiagnosticContext = z.infer<typeof DiagnosticContextSchema>;

export const DiagnosticCommandPayloadSchema = z
	.object({
		orderId: z.number().int().positive().optional(),
		orderTag: z.string().min(1).optional(),
		orderNote: z.string().min(1).optional(),
	})
	.default({});
export type DiagnosticCommandPayload = z.infer<
	typeof DiagnosticCommandPayloadSchema
>;

export const DiagnosticStepReportSchema = z.object({
	commandId: z.string().uuid(),
	commandType: DiagnosticCommandTypeSchema,
	commandStatus: DiagnosticCommandStatusSchema,
	outcome: DiagnosticStepOutcomeSchema,
	startedAt: z.string().nullable(),
	completedAt: z.string().nullable(),
	timeoutAt: z.string().nullable(),
	summary: z.string(),
	details: z.record(z.string(), z.unknown()).default({}),
});
export type DiagnosticStepReport = z.infer<typeof DiagnosticStepReportSchema>;

export const DiagnosticRunReportSchema = z.object({
	runId: z.string().uuid(),
	deviceId: z.union([z.string(), z.number()]),
	deviceName: z.string().nullable().optional(),
	appSource: z.string().nullable().optional(),
	status: DiagnosticRunStatusSchema,
	overallOutcome: DiagnosticStepOutcomeSchema,
	startedAt: z.string(),
	completedAt: z.string().nullable(),
	steps: z.array(DiagnosticStepReportSchema),
});
export type DiagnosticRunReport = z.infer<typeof DiagnosticRunReportSchema>;

export const DiagnosticRunSummarySchema = z.object({
	runId: z.string().uuid(),
	deviceId: z.union([z.string(), z.number()]),
	status: DiagnosticRunStatusSchema,
	overallOutcome: DiagnosticStepOutcomeSchema,
	startedAt: z.string(),
	completedAt: z.string().nullable(),
});
export type DiagnosticRunSummary = z.infer<typeof DiagnosticRunSummarySchema>;
