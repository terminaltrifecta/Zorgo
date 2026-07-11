
/**@description inputs for scaffold command */
export interface ScaffoldOptions {
	projectName: string;
	primaryColor?: string;
	backgroundColor?: string;
	includeTermsPage: boolean;
	includePrivacyPage: boolean;
	stripePublishableKey?: string;
	websiteSecretKey?: string;
}
