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
} from "./messagingQueues";

export { getBoss, startBoss, stopBoss } from "./boss";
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
	makeCreateRunSchema,
	type CreateMarketerRunRequest,
	type MarketerRunSource,
	type MarketerRunStatus,
	type MarketerRunContent,
	type PersonalMarketerRun,
	type OutboundMessageChannel,
	type OutboundMessageStatus,
	type OutboundMessage,
	type ContentVariant,
} from "../../universal/messagingSchemas";

export {
	generateSlug,
	createShortUrl,
	buildSmsText,
	resolveDestinationPayload,
} from "./shortUrl";

export {
	sendFranchiseSms,
	validateMessageCost,
	type SendSmsOptions,
	type SendSmsResult,
} from "./sms";

export {
	CHECKOUT_MARKETING_CHANNELS,
	getFranchiseIdForLocation,
	getSubscribedCustomerIds,
	hasActiveMarketingConsent,
	upsertMarketingConsent,
	subscribeCustomerFromCheckout,
	unsubscribeCustomerFromSms,
	getFranchiseIdsForTwilioPhoneNumber,
} from "./services/marketingConsent";

export {
	listCandidateCustomers,
	getFranchiseLocations,
	fetchCustomerDetails,
	type TargetCustomer,
} from "./services/targeting";

export {
	getPersonalizedContent,
	computeNextAllowedSendTime,
	type PersonalizedContent,
} from "./services/personalization";

export {
	loadCustomerBehaviorTraits,
	sampleSendTimeFromHistory,
} from "./services/behaviorTraits";

export {
	registerStrategy,
	listStrategies,
	getStrategy,
	selectStrategyForCustomer,
	reorderNudgeStrategy,
	promoPushStrategy,
	winBackRegularsStrategy,
	reactivateOneHitStrategy,
	type StrategyDefinition,
	type StrategyEligibility,
	type StrategyRenderContext,
	type StrategyRenderResult,
	type CustomerBehaviorTraits,
} from "./strategies";

export type { StrategySelection } from "./strategies";

export {
	generateRunContent,
	refineForRecipient,
	buildMessageWithFallback,
	buildContentVariant,
	type GenerateRunContentParams,
	type RefineRecipientInput,
	type RecipientRefinement,
	type FinalMessageChoice,
	type FinalMessageSource,
} from "./services/aiContent";
