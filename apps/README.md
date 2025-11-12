In order to embed a next.js app into our Turborepo, you must modify the following configuration files:

_REMOVE_ package-lock.json

# package.json

"dependencies": {
"@zorgo/ui": "workspace:_",
"@zorgo/utils": "workspace:_",
...

"devDependencies": {
"@config/typescript-config": "workspace:_",
"@config/eslint-config": "workspace:_",
...

# tsconfig.json

{
// Extend the base config from your shared package
"extends": "@config/typescript-config/nextjs.json",
...

**Here are the config files for an app**

# metro.config.js

// apps/zorgo_app/metro.config.js
const { getDefaultConfig } = require("expo/metro-config");
// const { withNativeWind } = require("nativewind/metro"); // Keep this commented out as it was removed in previous step
const path = require("path");

const projectRoot = \_\_dirname;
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

# babel.config.js

module.exports = function (api) {
api.cache(true)
return {
presets: [
["babel-preset-expo", { jsxImportSource: "nativewind" }],
"nativewind/babel",
],
plugins: [],
}
}

# /shims/PermissionsAndroid.web.js

// apps/zorgo_app/shims/PermissionsAndroid.web.js
export default {
check: async () => true, // Always return true for permission checks on web
request: async () => "granted", // Simulate granted permissions
PERMISSIONS: {}, // Empty object for permission constants
RESULTS: {}, // Empty object for result constants
};

# package.json

{
"name": "zorgo_app",
"version": "0.9.7",
"main": "expo-router/entry",
"scripts": {
"start": "EXPO_ROUTER_APP_ROOT=app expo start",
"android": "bash -c 'emulator -avd Pixel5 -accel on -no-snapshot-save -no-boot-anim & sleep 10 && expo start --android'",
"ios": "expo run:ios",
"web": "expo start --web"
},

... everything else
