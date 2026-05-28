import type {
	CreateMarketerRunRequest,
	OutboundMessageChannel,
	PersonalMarketerRun,
} from "../../universal/messagingSchemas";

/** Payload enqueued for the fanout worker, one per run. */
export interface PersonalMarketerRunJob {
	runId: string;
	franchiseId: number;
	dryRun: boolean;
	source: PersonalMarketerRun["source"];
	requestedStrategyId?: string | null;
	promotionId?: number | null;
	requestedByUserId?: string | null;
	createdAtISO: string;
}

/** Payload enqueued per-recipient from fanout into the SMS executor. */
export interface OutboundSmsJob {
	runId: string;
	outboundMessageId?: string;
	franchiseId: number;
	locationId: number;
	customerId: number;
	phoneNumber: string;
	firstName?: string | null;
	strategyId: string;
	promotionId?: number | null;
	sendAfterTime: string;
	dryRun: boolean;
	channel: OutboundMessageChannel;
}

export type { CreateMarketerRunRequest };
