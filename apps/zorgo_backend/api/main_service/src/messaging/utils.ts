export {
	getTargetCustomers,
	getFranchiseLocations,
	type TargetCustomer,
} from "./services/targeting";

export {
	getPersonalizedContent,
	computeNextAllowedSendTime,
	type PersonalizedContent,
} from "./services/personalization";

export {
	generateSlug,
	createShortUrl,
	buildSmsText,
} from "./services/shortUrl";
