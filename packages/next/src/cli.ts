import readline from "node:readline";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { ScaffoldOptions } from "./internal/scaffold/types";
import scaffold from "./internal/scaffold/scaffold";
import prompts from "prompts";
import {
	validateStripePublicKey,
	validateWebsiteSecretKey,
} from "./utils";

const targetDir = process.argv[2];

// urls for different environments. primarily
export const ENVIRONMENT_URLS: Record<string, string> = {
	local: "http://localhost:3000",
	staging: "https://staging.zorgo.ai",
	production: "https://api.zorgotech.com",
};

export let ZORGO_API_BASE_URL = ENVIRONMENT_URLS.production;


if (!targetDir) {
	console.error("Usage: zorgo-next <targetDir>");
	process.exit(1);
}

const questions = [
	{
		type: "text",
		name: "projectName",
		message: "What would you like to name this project?",
	},
	{
		type: "confirm",
		name: "includeTermsPage",
		message: "Include terms page?",
	},
	{
		type: "confirm",
		name: "includePrivacyPage",
		message: "Include privacy page?",
	},
	{
		type: "select",
		name: "environment",
		message: "Which environment are you using? (will change which environment we test keys against)",
		choices: [
			{ title: "Local", value: "local" },
			{ title: "Staging", value: "staging" },
			{ title: "Production", value: "production" },
		],
		initial: 0,
	},
	{
		type: "password",
		name: "stripePublishableKey",
		message: "Enter NEXT_PUBLIC_STRIPE_PUBLIC_KEY",
		validate: async (value: string) => {
			if (!value) {
				return "Invalid Stripe publishable key";
			}
			if (!(await validateStripePublicKey(value))) {
				return "Invalid Stripe publishable key";
			}
			return true;
		},
	},
	{
		type: "password",
		name: "websiteSecretKey",
		message: "Enter ZORGO_SITE_SECRET",
		validate: async (value: string) => {
			if (!value) {
				return "Data cannot be fetched without a secret";
			}
			if (!(await validateWebsiteSecretKey(value))) {
				return "That's not a valid ZORGO_SITE_SECRET";
			}
			return true;
		},
	}

]


// todo: handle if the user quits the prompt

async function main(targetDir: string) {
	// extract answers from cli
	const answers = await prompts(questions, {
		onSubmit: async (question, answer) => { // set base url to localhost if local env selected
			if (question.name === "environment") {
				ZORGO_API_BASE_URL = ENVIRONMENT_URLS[answer as string] ?? ENVIRONMENT_URLS.production;
			}
		},
	});

	// pass opts object into scaffold function
	const opts: ScaffoldOptions = {
		projectName: answers.projectName,
		includeTermsPage: answers.includeTermsPage,
		includePrivacyPage: answers.includePrivacyPage,
		stripePublishableKey: answers.stripePublishableKey,
		websiteSecretKey: answers.websiteSecretKey,
	};

	// generate project
	await scaffold(targetDir, opts);
	console.log(`Scaffolded ${answers.projectName} into ${targetDir}`);
}


main(targetDir);
