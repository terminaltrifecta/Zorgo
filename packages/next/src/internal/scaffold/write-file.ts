import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

export default function writeGeneratedFile(targetDir: string, relativePath: string, content: string) {
	const fullPath = join(targetDir, relativePath);
	mkdirSync(dirname(fullPath), { recursive: true });
	writeFileSync(fullPath, content);
}
