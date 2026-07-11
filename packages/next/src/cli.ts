import { ScaffoldOptions } from "./internal/scaffold/types";
import scaffold from "./internal/scaffold/scaffold";

const [targetDir, name] = process.argv.slice(2);

if (!targetDir || !name) {
	console.error("Usage: zorgo-next <targetDir> <projectName>");
	process.exit(1);
}

// should be taken from cli args
scaffold(targetDir, {
	projectName: name,
	includeTermsPage: true,
	includePrivacyPage: true,
}).then(() => {
	console.log(`Scaffolded ${name} into ${targetDir}`);
});
