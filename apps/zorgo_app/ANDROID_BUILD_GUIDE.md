# Android Build Troubleshooting Guide

This guide contains the essential fixes and troubleshooting steps to resolve common Android build issues for the zorgo_app Expo project in this monorepo.

## ✅ Quick Build Commands

### From Workspace Root

```bash
# Build zorgo_app
EXPO_USE_COMMUNITY_AUTOLINKING=1 pnpm turbo run build --filter=zorgo_app

# Build zorgo_kiosk
EXPO_USE_COMMUNITY_AUTOLINKING=1 pnpm turbo run build --filter=zorgo_kiosk
```

### From App Directory

```bash
cd apps/zorgo_app
EXPO_USE_COMMUNITY_AUTOLINKING=1 npx expo prebuild --clean --platform android
cd android && EXPO_USE_COMMUNITY_AUTOLINKING=1 ./gradlew build -x lint
```

## 🚨 Critical Fixes (Check These First)

### 1. Android SDK Location Missing

**Error:** `SDK location not found. Define a valid SDK location with an ANDROID_HOME environment variable or by setting the sdk.dir path in your project's local.properties file.`

**Fix:**

```bash
echo "sdk.dir=/Users/$(whoami)/Library/Android/sdk" > android/local.properties
```

**Verify:**

```bash
ls -la $ANDROID_HOME  # Should show Android SDK contents
```

### 2. expo-modules-core Plugin Conflicts

**Error:** `expo-module-gradle-plugin` was not found OR `com.android.library and com.android.application plugins cannot be applied`

**Fix:** Use React Native Community autolinking instead of Expo autolinking:

```bash
# Always use this environment variable
EXPO_USE_COMMUNITY_AUTOLINKING=1
```

Add to package.json build script:

```json
{
  "scripts": {
    "build": "cd android && EXPO_USE_COMMUNITY_AUTOLINKING=1 ./gradlew build -x lint"
  }
}
```

### 3. MinSdkVersion Compatibility

**Error:** `Minimum supported Gradle version is X.X.X. Current version is Y.Y.Y.` or star-io10 requires minSdkVersion 29

**Fix:** Update `android/build.gradle`:

```gradle
ext {
    minSdkVersion = Integer.parseInt(findProperty('android.minSdkVersion') ?: '29')
}
```

### 4. Star-io10 Native Library (If Using Star Printers)

**Error:** `Could not find :stario10:`

**Fix:** Add flatDir to `android/build.gradle`:

```gradle
allprojects {
    repositories {
        google()
        mavenCentral()
        maven { url 'https://www.jitpack.io' }
        flatDir {
            dirs "$rootDir/../../../node_modules/react-native-star-io10/android/src/lib"
        }
    }
}
```

### 5. Deprecated Dependencies

**Error:** `expo-app-loading` deprecation warnings

**Fix:**

```bash
# Remove from package.json
pnpm remove expo-app-loading

# Fix dependency versions
pnpm add @react-native-async-storage/async-storage@1.23.1 @react-native-community/slider@4.5.5 expo-av@~15.0.2 expo-blur@~14.0.3 expo-font@~13.0.4 expo-secure-store@~14.0.1 react-native-safe-area-context@4.12.0 @react-native-picker/picker@2.9.0
```

**Never manually install:** `expo-modules-core` (it should be automatically resolved)

## 🔧 Complete Troubleshooting Workflow

### Step 1: Clean Environment

```bash
cd apps/zorgo_app
rm -rf android node_modules
pnpm install
```

### Step 2: Fix Dependencies

```bash
# Check for issues
npx expo-doctor

# Fix any version mismatches
pnpm add [package]@[correct-version]  # From expo-doctor output
```

### Step 3: Clean Prebuild

```bash
echo "y" | EXPO_USE_COMMUNITY_AUTOLINKING=1 npx expo prebuild --clean --platform android
```

### Step 4: Apply Required Fixes

```bash
# SDK location
echo "sdk.dir=$ANDROID_HOME" > android/local.properties

# Update minSdkVersion in android/build.gradle to 29
# Add flatDir for star-io10 if needed
# Ensure build script uses EXPO_USE_COMMUNITY_AUTOLINKING=1
```

### Step 5: Test Build

```bash
cd android
EXPO_USE_COMMUNITY_AUTOLINKING=1 ./gradlew build -x lint
```

## 📋 Health Check Commands

### Verify Environment

```bash
# Check Android SDK
echo $ANDROID_HOME
ls -la $ANDROID_HOME

# Check if emulator is available
$ANDROID_HOME/emulator/emulator -list-avds

# Check autolinking resolution
npx expo-modules-autolinking resolve --platform android
```

### Verify Dependencies

```bash
# Check for issues
npx expo-doctor

# Check package versions
cat package.json | grep -E "(expo|react-native)"
```

## 🐛 Common Error Solutions

### "Project with path ':expo-modules-core' could not be found"

- Remove manually installed expo-modules-core: `pnpm remove expo-modules-core`
- Use community autolinking: `EXPO_USE_COMMUNITY_AUTOLINKING=1`
- Clean prebuild: `npx expo prebuild --clean --platform android`

### "Using flatDir should be avoided" warnings

- These are warnings, not errors - build will still succeed
- Unavoidable when using star-io10 dependency

### Memory/Metaspace Issues

Update `android/gradle.properties`:

```properties
org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m
```

### Build Cache Issues

```bash
cd android
./gradlew clean
./gradlew build -x lint --no-daemon
```

## 📝 Monorepo Specific Notes

- **Node Modules Location:** Dependencies are at workspace root (`../../../node_modules/`)
- **Path Resolution:** Use `$rootDir/../../../node_modules/` in gradle files
- **Environment Variables:** Always set `EXPO_USE_COMMUNITY_AUTOLINKING=1`
- **Build from Root:** Use `pnpm turbo run build --filter=zorgo_app`

## 🔍 Debug Tools

### Gradle with More Info

```bash
./gradlew build -x lint --stacktrace --info
```

### Check Autolinking

```bash
# See what modules are found
npx expo-modules-autolinking resolve --platform android

# Check React Native autolinking
npx react-native config
```

### Verify Generated Files

```bash
# Check settings.gradle autolinking configuration
cat android/settings.gradle

# Check what modules are included
grep -r "include" android/settings.gradle
```

## 📚 Documentation Links

- [Expo Android Development](https://docs.expo.dev/workflow/android-studio-emulator/)
- [React Native Android Setup](https://reactnative.dev/docs/environment-setup)
- [Expo Monorepo Guide](https://docs.expo.dev/guides/monorepos/)
- [Expo Autolinking](https://docs.expo.dev/modules/autolinking/)

---

**Last Updated:** January 2024  
**Tested With:** Expo SDK 52, React Native 0.76.9, Android SDK 35
