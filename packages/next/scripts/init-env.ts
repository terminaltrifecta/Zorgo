#!/usr/bin/env ts-node
// Adds GITHUB_PACKAGE_PUBLISH_TOKEN to the user's shell profile so the
// @terminaltrifecta registry auth in the root .npmrc resolves.

import { appendFileSync, readFileSync, writeFileSync, existsSync } from "fs";
import { homedir, platform } from "os";
import { join } from "path";
import readline from "readline";
import { exec } from "child_process";

const VAR_NAME = "GITHUB_PACKAGE_PUBLISH_TOKEN";
const TOKEN_URL = "https://github.com/settings/tokens/new";

if (platform() === "win32") {
	console.error("This script only supports macOS and Linux.");
	process.exit(1);
}

const profilePath = join(
	homedir(),
	(process.env.SHELL ?? "").includes("zsh") ? ".zshrc" : ".bashrc",
);

exec(`${platform() === "darwin" ? "open" : "xdg-open"} "${TOKEN_URL}"`);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question(`Paste your ${VAR_NAME}: `, (rawToken) => {
	rl.close();
	const token = rawToken.trim();
	if (!token) {
		console.error("No token entered, aborting.");
		process.exit(1);
	}

	const exportLine = `export ${VAR_NAME}="${token}"`;
	const existing = existsSync(profilePath) ? readFileSync(profilePath, "utf8") : "";
	const withoutOldExport = existing
		.split("\n")
		.filter((line) => !line.includes(`export ${VAR_NAME}=`))
		.join("\n");

	writeFileSync(profilePath, withoutOldExport);
	appendFileSync(profilePath, `${withoutOldExport.endsWith("\n") || !withoutOldExport ? "" : "\n"}${exportLine}\n`);

	console.log(`Added ${VAR_NAME} to ${profilePath}.`);
	console.log(`Run "source ${profilePath}" or restart your terminal to pick it up.`);
});
