#!/usr/bin/env node
// Sanity check for a just-built release APK: confirms the embedded JS bundle
// was actually generated after the newest edit in this app or in @zorgo
// (packages/zorgo), which lives outside android/app/build.gradle's JS input
// tracking and can otherwise get silently left out of a release build.
const fs = require("fs");
const path = require("path");

const APP_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(APP_DIR, "../..");
const BUNDLE_PATH = path.join(
  APP_DIR,
  "android/app/build/generated/assets/createBundleReleaseJsAndAssets/index.android.bundle"
);
const APK_PATH = path.join(APP_DIR, "android/app/build/outputs/apk/release/app-release.apk");

const SOURCE_ROOTS = [APP_DIR, path.join(REPO_ROOT, "packages/zorgo")];
const EXCLUDED_DIR_NAMES = new Set(["node_modules", "android", "ios", "build", ".git", ".expo", "scripts"]);
const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".json"]);

function newestMtime(dir) {
  let newest = { time: 0, file: null };
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (EXCLUDED_DIR_NAMES.has(entry.name)) continue;
        stack.push(path.join(current, entry.name));
      } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
        const full = path.join(current, entry.name);
        const mtime = fs.statSync(full).mtimeMs;
        if (mtime > newest.time) newest = { time: mtime, file: full };
      }
    }
  }
  return newest;
}

function fmt(ms) {
  return ms ? new Date(ms).toLocaleString() : "(missing)";
}

if (!fs.existsSync(BUNDLE_PATH)) {
  console.error(`\nJS bundle not found at ${BUNDLE_PATH} — did the gradle build fail?\n`);
  process.exit(1);
}

const bundleTime = fs.statSync(BUNDLE_PATH).mtimeMs;
const apkTime = fs.existsSync(APK_PATH) ? fs.statSync(APK_PATH).mtimeMs : null;

let newest = { time: 0, file: null };
for (const root of SOURCE_ROOTS) {
  const candidate = newestMtime(root);
  if (candidate.time > newest.time) newest = candidate;
}

console.log("\n--- release bundle freshness ---");
console.log(`JS bundle generated: ${fmt(bundleTime)}`);
console.log(`APK built:           ${fmt(apkTime)}`);
console.log(`Newest source edit:  ${fmt(newest.time)}  (${newest.file})`);

if (newest.time > bundleTime) {
  console.error(
    "\nWARNING: the JS bundle is OLDER than your most recently edited source file.\n" +
      "The release APK may not contain your latest changes — rerun the build.\n"
  );
  process.exit(1);
}

console.log("\nBundle is newer than all tracked source in this app and @zorgo — looks fresh.\n");
