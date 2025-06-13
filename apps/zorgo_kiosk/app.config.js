import 'dotenv/config';

export default {
  expo: {
    name: "ZorgoKiosk",
    slug: "ZorgoKiosk",
    scheme: "zorgokiosk",
    version: "1.0.0",
    newArchEnabled: true,
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#6200EA"
    },
    assetBundlePatterns: ["**/*"],
    ios: {
      supportsTablet: true
    },
    android: {
      package: "com.anonymous.ZorgoKiosk",
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#6200EA"
      }
    },
    web: {
      favicon: "./assets/favicon.png",
      bundler: "metro"
    },
    plugins: ["expo-router", "expo-font", "expo-secure-store"],
    extra: {
      router: {
        origin: false
      },
      eas: {
        projectId: "174848ea-441b-461b-9bd0-50f9e1339c61"
      }
    },
    owner: "kcjayd69"
  }
}; 