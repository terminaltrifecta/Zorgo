import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const EXCLUDED_NAMES = new Set([
  ".git",
  ".github",
  ".next",
  ".open-next",
  ".turbo",
  ".wrangler",
  "build",
  "coverage",
  "dist",
  "node_modules",
]);
const EXCLUDED_FILES = new Set([".DS_Store", "next-env.d.ts"]);
const EXCLUDED_RELATIVE_PATHS = new Set([
  ".zestia-sync.json",
  "scripts/zestia-sync.mjs",
]);

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const args = { _: [] };
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (!token.startsWith("--")) {
      args._.push(token);
      continue;
    }
    const key = token.slice(2);
    const value = rest[index + 1];
    if (value === undefined || value.startsWith("--")) {
      args[key] = "true";
      continue;
    }
    args[key] = value;
    index += 1;
  }
  return { command, args };
}

function normalizeRoot(root) {
  return path.resolve(root);
}

function shouldSkip(name) {
  if (EXCLUDED_NAMES.has(name) || EXCLUDED_FILES.has(name)) {
    return true;
  }

  if (name.startsWith(".env") && name !== ".env.example") {
    return true;
  }

  return false;
}

function listEntries(root, relative = "") {
  const absolute = path.join(root, relative);
  const names = readdirSync(absolute, { withFileTypes: true })
    .map((entry) => entry.name)
    .filter((name) => !shouldSkip(name))
    .sort((left, right) => left.localeCompare(right));

  const results = [];
  for (const name of names) {
    const nextRelative = relative ? path.posix.join(relative, name) : name;
    if (EXCLUDED_RELATIVE_PATHS.has(nextRelative)) {
      continue;
    }
    const absoluteEntry = path.join(root, nextRelative);
    const stats = lstatSync(absoluteEntry);
    if (stats.isDirectory()) {
      results.push({ path: nextRelative, type: "dir" });
      results.push(...listEntries(root, nextRelative));
      continue;
    }
    if (stats.isSymbolicLink()) {
      results.push({ path: nextRelative, type: "symlink" });
      continue;
    }
    if (stats.isFile()) {
      results.push({ path: nextRelative, type: "file" });
    }
  }
  return results;
}

function ensureParent(filePath) {
  mkdirSync(path.dirname(filePath), { recursive: true });
}

function mirrorTree(sourceRoot, destinationRoot) {
  const sourceEntries = listEntries(sourceRoot);
  const sourcePaths = new Set(sourceEntries.map((entry) => entry.path));

  if (existsSync(destinationRoot)) {
    const destinationEntries = listEntries(destinationRoot);
    for (const entry of destinationEntries.sort((left, right) =>
      right.path.localeCompare(left.path),
    )) {
      if (!sourcePaths.has(entry.path)) {
        rmSync(path.join(destinationRoot, entry.path), {
          force: true,
          recursive: true,
        });
      }
    }
  } else {
    mkdirSync(destinationRoot, { recursive: true });
  }

  for (const entry of sourceEntries) {
    const sourcePath = path.join(sourceRoot, entry.path);
    const destinationPath = path.join(destinationRoot, entry.path);

    if (entry.type === "dir") {
      mkdirSync(destinationPath, { recursive: true });
      continue;
    }

    ensureParent(destinationPath);

    if (entry.type === "symlink") {
      rmSync(destinationPath, { force: true, recursive: true });
      symlinkSync(readlinkSync(sourcePath), destinationPath);
      continue;
    }

    copyFileSync(sourcePath, destinationPath);
  }
}

function hashTree(root) {
  const digest = createHash("sha256");
  const entries = existsSync(root) ? listEntries(root) : [];

  for (const entry of entries) {
    if (entry.type !== "file" && entry.type !== "symlink") {
      continue;
    }
    digest.update(`${entry.type}:${entry.path}\n`);
    const absolute = path.join(root, entry.path);
    if (entry.type === "symlink") {
      digest.update(readlinkSync(absolute));
    } else {
      digest.update(readFileSync(absolute));
    }
    digest.update("\n");
  }

  return digest.digest("hex");
}

function readMetadata(filePath) {
  if (!existsSync(filePath)) {
    return { channels: {} };
  }
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function writeMetadata(filePath, data) {
  ensureParent(filePath);
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

function getRequired(args, key) {
  const value = args[key];
  if (!value) {
    throw new Error(`Missing required argument --${key}`);
  }
  return value;
}

function run() {
  const { command, args } = parseArgs(process.argv.slice(2));

  if (command === "mirror") {
    mirrorTree(
      normalizeRoot(getRequired(args, "source")),
      normalizeRoot(getRequired(args, "destination")),
    );
    return;
  }

  if (command === "hash") {
    process.stdout.write(
      `${hashTree(normalizeRoot(getRequired(args, "root")))}\n`,
    );
    return;
  }

  if (command === "get-channel") {
    const metadata = readMetadata(normalizeRoot(getRequired(args, "metadata")));
    const channel = metadata.channels?.[getRequired(args, "channel")] ?? {};
    process.stdout.write(`${JSON.stringify(channel)}\n`);
    return;
  }

  if (command === "set-channel") {
    const metadataPath = normalizeRoot(getRequired(args, "metadata"));
    const metadata = readMetadata(metadataPath);
    const channelName = getRequired(args, "channel");
    metadata.channels ??= {};
    metadata.channels[channelName] = {
      importedTreeHash: getRequired(args, "tree-hash"),
      sourceRevision: getRequired(args, "source-revision"),
      updatedAt: getRequired(args, "updated-at"),
    };
    writeMetadata(metadataPath, metadata);
    return;
  }

  throw new Error(`Unknown command: ${command ?? "<none>"}`);
}

run();
