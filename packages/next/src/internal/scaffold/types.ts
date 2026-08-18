
/**@description inputs for scaffold command */
export interface ScaffoldOptions {
	projectUrl: string;
	projectName: string;
	/** Customer-facing restaurant name, used on the legal pages. */
	franchiseName: string;
	apiBaseUrl: string;
	includeTermsPage: boolean;
	includePrivacyPage: boolean;
	stripePublishableKey?: string;
	websiteSecret?: string;
}
