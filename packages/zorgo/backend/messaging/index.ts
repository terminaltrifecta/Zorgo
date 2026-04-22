export {
	CADENCE_COOLDOWN_DAYS,
	SMS_CHAR_LIMIT,
	SEND_WINDOW_DEFAULT,
	SHORT_URL_TTL_DAYS,
	OPT_OUT_FOOTER,
	REGULARS_MIN_ORDERS,
	REGULARS_LOOKBACK_MONTHS,
	BIG_BUYERS_MIN_AOV_CENTS,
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
	CreateBlastBodySchema,
	type CreateBlastRequest,
	type MessageBlastJob,
	type IndividualMessageBlast,
} from "./messageBlastTypes";

export {
	createMessageBlastJob,
	type MessageBlastJobDeps,
} from "./createMessageBlastJob";

export { generateSlug, createShortUrl, buildSmsText } from "./shortUrl";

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
	getTargetCustomers,
	getFranchiseLocations,
	fetchCustomerDetails,
	type TargetCustomer,
} from "./services/targeting";

export {
	getPersonalizedContent,
	computeNextAllowedSendTime,
	type PersonalizedContent,
} from "./services/personalization";
