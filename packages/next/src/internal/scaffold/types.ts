
/**@description inputs for scaffold command */
export interface ScaffoldOptions {
	projectUrl: string;
	projectName: string;
	primaryColor?: string;
	backgroundColor?: string;
	includeTermsPage: boolean;
	includePrivacyPage: boolean;
	stripePublishableKey?: string;
	websiteSecret?: string;
}
