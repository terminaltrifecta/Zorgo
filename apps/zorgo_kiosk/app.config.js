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
      bundleIdentifier: "com.zorgo.kiosk",
      supportsTablet: true,
      infoPlist: {
        "NSBluetoothAlwaysUsageDescription": "This app uses Bluetooth to connect to payment card readers",
        "NSBluetoothPeripheralUsageDescription": "This app uses Bluetooth to connect to payment card readers",
        "NSLocationWhenInUseUsageDescription": "This app needs location access to scan for Bluetooth payment card readers",
        "NSMicrophoneUsageDescription": "This app needs access to your microphone for voice features.",
        "NSSpeechRecognitionUsageDescription": "This app needs speech recognition to convert your voice to text.",
        "UIBackgroundModes": ["bluetooth-central"]
      }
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
    plugins: [
      "expo-router", 
      "expo-font", 
      "expo-secure-store",
      [
        "react-native-permissions",
        {
          "iosPermissions": [
            "LocationWhenInUse",
            "Microphone",
            "SpeechRecognition"
          ]
        }
      ]
    ],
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