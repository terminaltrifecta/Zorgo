const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);
config.watchFolders = [workspaceRoot];
// Block other apps in the monorepo to prevent conflicts
const otherApps = [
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

// Merge with any existing blockList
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

// Prefer workspace root modules to avoid duplicates
config.resolver.extraNodeModules = {
	...config.resolver.extraNodeModules,
	react: path.resolve(workspaceRoot, "node_modules/react"),
	"react-dom": path.resolve(workspaceRoot, "node_modules/react-dom"),
	"expo-router": path.resolve(workspaceRoot, "node_modules/expo-router"),
	"@babel/core": path.resolve(workspaceRoot, "node_modules/@babel/core"),
	"react-native-safe-area-context": path.resolve(
		workspaceRoot,
		"node_modules/react-native-safe-area-context"
	),
	"@react-navigation/native": path.resolve(
		workspaceRoot,
		"node_modules/@react-navigation/native"
	),
	"@shared": path.resolve(workspaceRoot, "packages/shared/src"),
};

config.resolver.alias = {
	...(config.resolver.alias ?? {}),
	"@shared": path.resolve(workspaceRoot, "packages/shared/src"),
};


module.exports = withNativeWind(config, { input: "./global.css" });
