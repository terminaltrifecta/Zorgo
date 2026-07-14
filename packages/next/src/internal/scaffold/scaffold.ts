import { cp, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import writeGeneratedFile from "./write-file";
import type { ScaffoldOptions } from "./types";

import generatePackageJson from "./templates/tree/package.json.gen";
import generateWranglerConfig from "./templates/tree/wrangler.jsonc.gen";
import generateGlobalsCss from "./templates/tree/app/globals.css.gen";
import generateLayout from "./templates/tree/app/layout.tsx.gen";
import generateIcon from "./templates/tree/app/icon.tsx.gen";
import generateTermsPage from "./templates/tree/app/terms/page.tsx.gen";
import generatePrivacyPage from "./templates/tree/app/privacy/page.tsx.gen";
import generateEnvFile from "./templates/tree/.env.gen";
import generateSitemap from "./templates/tree/app/sitemap.ts.gen";

// static + generated files live side by side under templates/tree, mirroring
// the scaffolded project's own layout; "templates/" itself only exists so
// tsup's publicDir has a single folder to copy into dist as "tree"
const TREE_DIR = join(__dirname, "tree");

// dynamic files, keyed by their output path relative to the target directory
const GENERATED_FILES: {
	path: string;
	generate: (opts: ScaffoldOptions) => string | undefined
}[] = [
		{ path: "package.json", generate: generatePackageJson },
		{ path: "wrangler.jsonc", generate: generateWranglerConfig },
		{ path: "app/globals.css", generate: generateGlobalsCss },
		{ path: "app/layout.tsx", generate: generateLayout },
		{ path: "app/icon.tsx", generate: generateIcon },
		{ path: "app/terms/page.tsx", generate: generateTermsPage },
		{ path: "app/privacy/page.tsx", generate: generatePrivacyPage },
		{ path: ".env", generate: generateEnvFile },
		{ path: "app/sitemap.ts", generate: generateSitemap },
	];

export default async function scaffold(
	targetDir: string,
	opts: ScaffoldOptions
) {
	// copy non-generated files
	await cp(TREE_DIR, targetDir, {
		recursive: true,
		filter: (src) => !src.endsWith(".gen.ts"),
	});

	// rename gitignore to .gitignore
	const gitignore = join(targetDir, "gitignore");
	if (existsSync(gitignore)) {
		await rename(gitignore, join(targetDir, ".gitignore"));
	}

	// generate all dynamic files
	for (const file of GENERATED_FILES) {
		const content = file.generate(opts);
		if (content !== undefined) {
			writeGeneratedFile(targetDir, file.path, content);
		}
	}
}
