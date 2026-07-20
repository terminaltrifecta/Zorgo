import { z } from "zod";

// -- Recursive Alert Tree --

type AlertPage = {
	pageId: string;
	title: string;
	body: string;
	options: AlertOption[];
};

type AlertOption = {
	label: string;
	value: string;
	inputType: "select" | "text" | "number";
	next?: AlertPage;
};

export const AlertOptionSchema: z.ZodType<AlertOption> = z.object({
	label: z.string(),
	value: z.string(),
	inputType: z.enum(["select", "text", "number"]),
	next: z.lazy(() => AlertPageSchema).optional(),
});

export const AlertPageSchema: z.ZodType<AlertPage> = z.object({
	pageId: z.string(),
	title: z.string(),
	body: z.string(),
	options: z.array(AlertOptionSchema),
});

export type { AlertPage, AlertOption };

// -- Response Path --

export const AlertResponseEntrySchema = z.object({
	pageId: z.string(),
	value: z.string(),
});
export type AlertResponseEntry = z.infer<typeof AlertResponseEntrySchema>;

export const AlertResponsePathSchema = z.array(AlertResponseEntrySchema);
export type AlertResponsePath = z.infer<typeof AlertResponsePathSchema>;

// -- Enums --

export const AgentAlertChannelSchema = z.enum(["tech", "pos", "both", "dev_portal", "slack"]);
export type AgentAlertChannel = z.infer<typeof AgentAlertChannelSchema>;

export const AgentAlertSeveritySchema = z.enum(["info", "warning", "critical"]);
export type AgentAlertSeverity = z.infer<typeof AgentAlertSeveritySchema>;

export const AgentAlertStatusSchema = z.enum([
	"pending",
	"seen",
	"responded",
	"expired",
	"dismissed",
]);
export type AgentAlertStatus = z.infer<typeof AgentAlertStatusSchema>;

// -- Trigger Result --
// Populated by agent_service (see SkillTriggerOutput).

export const TriggerResultSchema = z.object({
	franchiseId: z.number(),
	locationId: z.number().optional(),
	severity: AgentAlertSeveritySchema,
	skillData: z.record(z.string(), z.unknown()),
});
export type TriggerResult = z.infer<typeof TriggerResultSchema>;
