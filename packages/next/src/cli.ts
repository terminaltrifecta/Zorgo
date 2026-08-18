import readline from "node:readline";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { ScaffoldOptions } from "./internal/scaffold/types";
import scaffold from "./internal/scaffold/scaffold";
import prompts from "prompts";
import {
	validateStripePublicKey,
	validateWebsiteSecret,
} from "./utils";
import { Environments } from "@zorgo/universal/constants";

// todo: single url
const ENV_URLS: Record<string, Environments> = {
	local: Environments.Development,
	staging: Environments.Staging,
	production: Environments.Production,
};

export let ZORGO_API_BASE_URL = Environments.Development;


const {
	values: flags,
	positionals
} = parseArgs({
	args: process.argv.slice(2),
	allowPositionals: true,
	options: {
		"project-url": { type: "string" },
		"project-name": { type: "string" },
		"franchise-name": { type: "string" },
		"terms": { type: "boolean" },
		"privacy": { type: "boolean" },
		"environment": { type: "string" },
		"stripe-key": { type: "string" },
		"website-secret": { type: "string" },
		"non-interactive": { type: "boolean" },
	},
});

// usage: `zorgo init [targetDir]` — the `init` verb is optional/eaten here so
// both `npx zorgo init my-site` and `zorgo my-site` work. targetDir is optional;
// when omitted it defaults to a slug of the project name (computed in main()).
const args = positionals[0] === "init" ? positionals.slice(1) : positionals;
const targetDirArg = args[0];

// ponytail: inline slug, not worth a dep or shared util for one call site
const slugify = (s: string) =>
	s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "zorgo-site";

if (flags["environment"] && !(flags["environment"] in ENV_URLS)) {
	console.error(`Invalid --environment "${flags["environment"]}". Expected one of: ${Object.keys(ENV_URLS).join(", ")}`);
	process.exit(1);
}
if (flags["environment"]) {
	// guarded by the `in ENV_URLS` check above, so the lookup is defined.
	ZORGO_API_BASE_URL = ENV_URLS[flags["environment"]]!;
}

// a question for every property of ScaffoldOptions
const questions = [
	{
		type: "text",
		name: "projectUrl",
		message: "What is the site's URL?",
	},
	{
		type: "text",
		name: "projectName",
		message: "What would you like to name this project?",
	},
	{
		type: "text",
		name: "franchiseName",
		message: "What is the restaurant called on the site? (used on the legal pages)",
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
		name: "websiteSecret",
		message: "Enter ZORGO_SITE_SECRET",
		validate: async (value: string) => {
			if (!value) {
				return "Data cannot be fetched without a secret";
			}
			if (!(await validateWebsiteSecret(value))) {
				return "That's not a valid ZORGO_SITE_SECRET";
			}
			return true;
		},
	}

]

// extract answers from cli flags
const flagAnswers: Partial<ScaffoldOptions> & { environment?: string } = {
	...(flags["project-url"] && { projectUrl: flags["project-url"] }),
	...(flags["project-name"] && { projectName: flags["project-name"] }),
	...(flags["franchise-name"] && { franchiseName: flags["franchise-name"] }),
	...(flags["terms"] && { includeTermsPage: true }),
	...(flags["privacy"] && { includePrivacyPage: true }),
	...(flags["environment"] && { environment: flags["environment"] }),
	...(flags["stripe-key"] && { stripePublishableKey: flags["stripe-key"] }),
	...(flags["website-secret"] && { websiteSecret: flags["website-secret"] }),
};

async function main() {
	// --non-interactive has sensible defaults for the boolean/environment toggles
	if (flags["non-interactive"]) {
		flagAnswers.franchiseName ??= flagAnswers.projectName;
		flagAnswers.includeTermsPage ??= false;
		flagAnswers.includePrivacyPage ??= false;
		flagAnswers.environment ??= "local";
	}

	const remainingQuestions = questions.filter((q) => !(q.name in flagAnswers));

	if (flags["non-interactive"] && remainingQuestions.length > 0) {
		console.error(
			`Missing required flags for non-interactive mode: ${remainingQuestions.map((q) => q.name).join(", ")}`
		);
		process.exit(1);
	}

	// validate secrets passed directly via flags (prompts only validates what it asks)
	if (flags["stripe-key"] && !(await validateStripePublicKey(flags["stripe-key"]))) {
		console.error("Invalid --stripe-key");
		process.exit(1);
	}
	if (flags["website-secret"] && !(await validateWebsiteSecret(flags["website-secret"]))) {
		console.error("Invalid --website-secret");
		process.exit(1);
	}

	// extract answers from cli
	const promptedAnswers = remainingQuestions.length
		? await prompts(remainingQuestions, {
			onSubmit: async (question, answer) => { // point key validation at the chosen env's API
				if (question.name === "environment") {
					ZORGO_API_BASE_URL = ENV_URLS[answer as string] ?? Environments.Development;
				}
			},
		})
		: {};

	const answers: Partial<ScaffoldOptions> = { ...flagAnswers, ...promptedAnswers };

	// pass opts object into scaffold function
	// (missing a required ScaffoldOptions field here is a compile error)
	const opts: ScaffoldOptions = {
		projectUrl: answers.projectUrl!,
		projectName: answers.projectName!,
		franchiseName: answers.franchiseName || answers.projectName!,
		apiBaseUrl: ZORGO_API_BASE_URL,
		includeTermsPage: answers.includeTermsPage!,
		includePrivacyPage: answers.includePrivacyPage!,
		stripePublishableKey: answers.stripePublishableKey,
		websiteSecret: answers.websiteSecret,
	};

	// default the output dir to a slug of the project name when not given
	const targetDir = targetDirArg ?? slugify(opts.projectName);

	// generate project
	await scaffold(targetDir, opts);
	console.log(`Scaffolded ${answers.projectName} into ${targetDir}`);
}


main();
