const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [projectRoot, workspaceRoot];

config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// Keep resolveSymlinks false for pnpm
config.resolver.resolveSymlinks = false;

// Block other apps in the monorepo to prevent conflicts
const otherApps = ["zorgo_app", "web", "docs", "zorgo_site", "zorgo_backend"];
const blockListEntries = otherApps.map(
  (appDir) =>
    new RegExp(
      `^${path.resolve(workspaceRoot, `apps/${appDir}`).replace(/[/\\]/g, "[/\\\\]")}[/\\\\].*`
    )
);

// More robust way to extend blockList
const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : []; // If it exists but not array (e.g. single RegExp), wrap it. If null/undefined, empty array.

config.resolver.blockList = [...existingBlockList, ...blockListEntries];

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  "expo-router": path.resolve(workspaceRoot, "node_modules/expo-router"),
  "@babel/core": path.resolve(workspaceRoot, "node_modules/@babel/core"),
};

module.exports = withNativeWind(config, {
  input: "./global.css",
  inlineNativeRem: 16, // Explicitly set base rem value for iOS
});
