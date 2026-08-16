export {
	CADENCE_COOLDOWN_DAYS,
	SMS_CHAR_LIMIT,
	SEND_WINDOW_DEFAULT,
	SHORT_URL_TTL_DAYS,
	OPT_OUT_FOOTER,
	JOB_SINGLETON_SECONDS,
	BOSS_BATCH_SIZE,
	PGBOSS_SCHEMA,
} from "./config";

export {
	MessagingQueues,
	ALL_MESSAGING_QUEUES,
	type MessagingQueueName,
	type EligibilityResearchJob,
} from "./messagingQueues";

export { getBoss, startBoss, stopBoss } from "./boss";
export { emitAgentEvent, type AgentEventJob } from "./emitAgentEvent";
export { cancelQueuedMessages } from "./cancelQueuedMessages";

export {
	createPersonalMarketerRun,
	type CreateMarketerRunDeps,
	type CreateMarketerRunResult,
} from "./createPersonalMarketerRun";

export {
	type PersonalMarketerRunJob,
	type OutboundSmsJob,
} from "./marketerRunTypes";

export {
	CreateMarketerRunBodySchema,
	type CreateMarketerRunRequest,
	type MarketerRunSource,
	type MarketerRunStatus,
	type PersonalMarketerRun,
	type OutboundMessageChannel,
	type OutboundMessageStatus,
	type OutboundMessage,
} from "../../universal/messagingSchemas";

export { generateSlug, createShortUrl, buildSmsText } from "./shortUrl";

export {
	sendSms,
	sendFranchiseSms,
	validateMessageCost,
	type SendSmsOptions,
	type SendFranchiseSmsOptions,
	type SendSmsResult,
} from "./sms";

export {
	CHECKOUT_MARKETING_CHANNELS,
	getFranchiseIdForLocation,
	getSubscribedCustomerIds,
	hasActiveMarketingConsent,
	upsertMarketingConsent,
	unsubscribeCustomerFromSms,
	getFranchiseIdsForTwilioPhoneNumber,
} from "./services/marketingConsent";

export { listCandidateCustomers } from "./services/targeting";

export {
	getPersonalizedContent,
	computeNextAllowedSendTime,
	type PersonalizedContent,
} from "./services/personalization";

export {
	loadCustomerBehaviorTraits,
	updateCustomerBehaviorTraits,
	sampleSendTimeFromHistory,
	type CustomerBehaviorTraits,
} from "./services/behaviorTraits";

export {
	listStrategies,
	getStrategy,
	formatStrategyMessage,
	selectStrategyForCustomer,
	habitBuilderStrategy,
	routineRescuerStrategy,
	type StrategyDefinition,
	type StrategyEligibility,
	type StrategyAction,
	type StrategyMessageParts,
	type StrategyRenderContext,
	type StrategyRenderResult,
} from "./strategies";

export type { StrategySelection } from "./strategies";
