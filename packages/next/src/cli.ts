import readline from "node:readline";
import { ScaffoldOptions } from "./internal/scaffold/types";
import scaffold from "./internal/scaffold/scaffold";
import prompts from "prompts";

const targetDir = process.argv[2];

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
		type: "password",
		name: "stripeSecretKey",
		message: "Enter NEXT_PUBLIC_STRIPE_PUBLIC_KEY",
		validate: (value) => {
			if (!value) {
				return "How will you take payments retard?";
			}
			return true;
		},
	},
	{
		type: "password",
		name: "websiteSecretKey",
		message: "Enter ZORGO_SITE_SECRET",
		validate: (value) => {
			if (!value) {
				return "Data cannot be fetched without a secret";
			}
			return true;
		},
	}

]


async function main(targetDir: string) {
	// extract answers from cli
	const answers = await prompts(questions);

	// pass opts object into scaffold function
	const opts: ScaffoldOptions = {
		projectName: answers.projectName,
		includeTermsPage: answers.includeTermsPage,
		includePrivacyPage: answers.includePrivacyPage,
		stripeSecretKey: answers.stripeSecretKey || undefined,
		websiteSecretKey: answers.websiteSecretKey || undefined,
	};

	// generate project
	await scaffold(targetDir, opts);
	console.log(`Scaffolded ${answers.projectName} into ${targetDir}`);
}

main(targetDir);
