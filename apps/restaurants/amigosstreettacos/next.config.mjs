/** @type {import('next').NextConfig} */
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import path from "path";
import { fileURLToPath } from "url";

// ES module equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const nextConfig = {
	images: {
		domains: ["picsum.photos"],
	},
	transpilePackages: [
		"recharts",
		"react-smooth",
		"fast-equals",
		"@zorgo/shared",
	],
	webpack: (config, { webpack }) => {
		// Configure resolve extensions to prefer .web.ts files
		config.resolve.extensions = [
			".web.tsx",
			".web.ts",
			".web.jsx",
			".web.js",
			...config.resolve.extensions,
		];

		// Ignore React Native and Expo packages that are not compatible with web
		// This prevents webpack from trying to parse React Native code
		config.plugins.push(
			new webpack.IgnorePlugin({
				checkResource(resource, context) {
					// Ignore React Native and Expo packages
					const reactNativePackages = [
						"react-native",
						"@react-native",
						"expo",
						"@expo",
						"expo-router",
						"@expo/vector-icons",
						"expo-modules-core",
						"expo-web-browser",
						"expo-linking",
						"react-native-device-info",
						"react-native-safe-area-context",
						"@react-native-async-storage/async-storage",
						"@stripe/stripe-terminal-react-native",
					];

					// Check if the resource is from a React Native/Expo package
					for (const pkg of reactNativePackages) {
						if (
							resource.includes(`node_modules/${pkg}`) ||
							resource.includes(`node_modules\\${pkg}`)
						) {
							return true;
						}
					}

					// Also ignore React Native packages by pattern
					if (
						/node_modules[\/\\](react-native|@react-native|expo|@expo)[\/\\]/.test(
							resource
						)
					) {
						return true;
					}

					return false;
				},
			})
		);

		// Replace components/index with components/index.web for web builds
		// This ensures webpack uses the web-specific export that excludes mobile components
		const fs = require("fs");
		const sharedComponentsWebPath = path.resolve(
			__dirname,
			"../../packages/shared/dist/components/index.web.js"
		);

		config.plugins.push(
			new webpack.NormalModuleReplacementPlugin(
				/packages\/shared\/dist\/components\/index\.js$/,
				(resource) => {
					// If the web version exists, use it instead
					if (fs.existsSync(sharedComponentsWebPath)) {
						resource.request = resource.request.replace(
							/index\.js$/,
							"index.web.js"
						);
					}
				}
			)
		);

		// Provide fallbacks for React Native modules
		config.resolve.fallback = {
			...config.resolve.fallback,
			"react-native": false,
			"@react-native-async-storage/async-storage": false,
			"expo-web-browser": false,
			"expo-linking": false,
			"react-native-device-info": false,
			"@expo/vector-icons": false,
			"expo-modules-core": false,
			"expo-router": false,
			"react-native-safe-area-context": false,
			"@stripe/stripe-terminal-react-native": false,
		};

		return config;
	},
};

export default nextConfig;

// Only initialize Cloudflare dev mode when NOT building for Vercel
if (!process.env.VERCEL) {
	initOpenNextCloudflareForDev();
}
