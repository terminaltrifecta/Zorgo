const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

const otherApps = [
  "zorgo_pos",
  "zorgo_kiosk",
  "zorgo_app",
  "web",
  "docs",
  "zorgo_site",
  "zorgo_backend",
];
const blockListEntries = otherApps.map(
  (appDir) =>
    new RegExp(
      `^${path.resolve(workspaceRoot, `apps/${appDir}`).replace(/[/\\]/g, "[/\\\\]")}[/\\\\].*`
    )
);

const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];

config.resolver.blockList = [
  ...existingBlockList,
  ...blockListEntries,
  /react-test-renderer/,
];

const zorgoPackageRoot = path.resolve(workspaceRoot, "packages/zorgo");

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  "@zorgo": zorgoPackageRoot,
  react: path.resolve(workspaceRoot, "node_modules/react"),
  "react-dom": path.resolve(workspaceRoot, "node_modules/react-dom"),
  "expo-router": path.resolve(workspaceRoot, "node_modules/expo-router"),
  "@babel/core": path.resolve(workspaceRoot, "node_modules/@babel/core"),
  nativewind: path.resolve(workspaceRoot, "node_modules/nativewind"),
  "react-native-css-interop": path.resolve(
    workspaceRoot,
    "node_modules/react-native-css-interop"
  ),
  "react-native-safe-area-context": path.resolve(
    workspaceRoot,
    "node_modules/react-native-safe-area-context"
  ),
  "@react-navigation/native": path.resolve(
    workspaceRoot,
    "node_modules/@react-navigation/native"
  ),
};

// Expo's default monorepo watchFolders include every workspace package. On Windows,
// Metro often fails with "Failed to start watch mode" when there are many watch roots.
// Metro's Bundler then swallows the init error but leaves the dependency graph without
// a file system, and NativeWind (react-native-css-interop) crashes on getSha1.
// This app resolves libraries through the hoisted root node_modules only.
if (
  process.platform === "win32" &&
  process.env.ZORGO_METRO_FULL_WORKSPACE_WATCH !== "1"
) {
  config.watchFolders = [
    path.join(workspaceRoot, "node_modules"),
    zorgoPackageRoot,
  ];
}

module.exports = withNativeWind(config, { input: "./global.css" });
