import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, "..");
const restaurantsNodeModules = path.resolve(appDir, "..", "node_modules");

const shadowPackages = [
  {
    name: "next",
    requiredFiles: [
      "package.json",
      "dist/pages/_app.js",
      "dist/shared/lib/utils.js",
      "dist/shared/lib/constants.js",
      "dist/server/get-page-files.js",
      "dist/server/htmlescape.js",
      "dist/lib/is-error.js",
    ],
  },
  {
    name: "styled-jsx",
    requiredFiles: ["package.json", "index.js", "style.js", "dist/index/index.js"],
  },
];

for (const shadowPackage of shadowPackages) {
  const packageDir = path.join(restaurantsNodeModules, shadowPackage.name);

  if (!fs.existsSync(packageDir)) {
    continue;
  }

  const missingFiles = shadowPackage.requiredFiles.filter(
    (relativeFile) => !fs.existsSync(path.join(packageDir, relativeFile)),
  );

  if (missingFiles.length === 0) {
    continue;
  }

  fs.rmSync(packageDir, { recursive: true, force: true });
  console.warn(
    `[cleanup-shadowed-next] Removed invalid shadow package "${shadowPackage.name}" at ${packageDir}. Missing: ${missingFiles.join(
      ", ",
    )}`,
  );
}
