import { z } from "zod";
import {
	MessageBlastTypeSchema,
	TargetGroupSchema,
	type TargetGroup,
} from "@zorgo/universal";

// ----------------------------------------------------------------
// API Request Schema (validated at route edge)
// ----------------------------------------------------------------

export const CreateBlastBodySchema = z
	.object({
		type: MessageBlastTypeSchema.default("manual"),
		targetGroup: TargetGroupSchema,
		promotionId: z.number().int().nullable().optional(),
		dryRun: z.boolean().default(true),
	})
	.strict();

export type CreateBlastRequest = z.infer<typeof CreateBlastBodySchema>;

// ----------------------------------------------------------------
// Queue Job Payloads (internal; trusted after producer/fan-out)
// ----------------------------------------------------------------

/** Payload for big-blasts queue jobs. */
export interface MessageBlastJob {
	blastId: string;
	franchiseId: number;
	targetGroup: TargetGroup;
	promotionId?: number | null;
	requestedByUserId?: string;
	dryRun: boolean;
	createdAtISO: string;
}

/** Payload for individual-sms queue jobs. */
export interface IndividualMessageBlast {
	blastId: string;
	franchiseId: number;
	customerId: number;
	phoneNumber: string;
	promotionId?: number | null;
	sendAfterISO: string;
	dryRun: boolean;
}
