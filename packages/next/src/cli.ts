import readline from "node:readline";
import { ScaffoldOptions } from "./internal/scaffold/types";
import scaffold from "./internal/scaffold/scaffold";

const targetDir = process.argv[2];

if (!targetDir) {
	console.error("Usage: zorgo-next <targetDir>");
	process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const lines = rl[Symbol.asyncIterator]();

async function ask(question: string): Promise<string> {
	process.stdout.write(question);
	const { value, done } = await lines.next();
	return done ? "" : value.trim();
}

async function askYesNo(question: string): Promise<boolean> {
	const answer = (await ask(`${question} (Y/n) `)).toLowerCase();
	return answer === "" || answer.startsWith("y");
}

async function main(targetDir: string) {
	const projectName = await ask("Project name: ");
	const includeTermsPage = await askYesNo("Include terms page?");
	const includePrivacyPage = await askYesNo("Include privacy page?");
	const stripeSecretKey = await ask("Paste Stripe secret key (leave blank to skip): ");
	rl.close();

	const opts: ScaffoldOptions = {
		projectName,
		includeTermsPage,
		includePrivacyPage,
		stripeSecretKey: stripeSecretKey || undefined,
	};

	await scaffold(targetDir, opts);
	console.log(`Scaffolded ${projectName} into ${targetDir}`);
}

main(targetDir);
