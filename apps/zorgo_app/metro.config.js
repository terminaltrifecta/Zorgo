// apps/zorgo_app/metro.config.js
const { getDefaultConfig } = require("expo/metro-config");
// const { withNativeWind } = require("nativewind/metro"); // Keep this commented out as it was removed in previous step
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [projectRoot, workspaceRoot];

config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// config.resolver.disableHierarchicalLookup = true; // Remove or comment out this line
config.resolver.resolveSymlinks = false;

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  "expo-router": path.resolve(workspaceRoot, "node_modules/expo-router"),
  "@babel/core": path.resolve(workspaceRoot, "node_modules/@babel/core"),
};

// module.exports = withNativeWind(config, { input: "./global.css" }); // Keep this commented out
module.exports = config; // Export the raw config
