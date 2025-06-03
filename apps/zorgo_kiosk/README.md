# Zorgo Mobile Application

This directory contains the source code for the Zorgo mobile application, built with React Native and Expo.

## Overview

The Zorgo app allows users to browse restaurants, view menus, place orders, and track deliveries. It interacts with the Zorgo backend services for data and functionality.

## Development Setup

To set up the development environment for the Zorgo mobile app, follow these steps:

1.  **Prerequisites:**
    *   Node.js (LTS version recommended)
    *   npm or Yarn
    *   Expo CLI: `npm install -g expo-cli`
    *   Git

2.  **Clone the repository (if not already done):**
    ```bash
    git clone <repository_url>
    cd <repository_url>/apps/zorgo_app
    ```

3.  **Install dependencies:**
    ```bash
    npm install
    # or
    yarn install
    ```

4.  **Environment Variables:**
    *   Ensure you have a `.env` file in this directory (`apps/zorgo_app/.env`) if required by the application for API keys or other configurations. This file is likely gitignored, so you might need to create it based on a template or instructions from the team.

## Running the App

1.  **Start the Metro Bundler:**
    ```bash
    npm start
    # or
    yarn start
    # or
    expo start
    ```
2.  **Run on an emulator/simulator or physical device:**
    *   **iOS Simulator:** Press `i` in the terminal where Metro Bundler is running. (Requires Xcode)
    *   **Android Emulator:** Press `a` in the terminal. (Requires Android Studio and a configured emulator)
    *   **Physical Device:** Install the Expo Go app on your iOS or Android device. Scan the QR code displayed in the terminal or browser window that opens when you start the bundler.

## Project Structure

A brief overview of the key directories and files:

-   `app/`: Contains the main application code, including screens, navigation, components, and business logic.
    -   `_layout.tsx`: Defines the root layout and navigation structure.
    -   `authPages/`: Screens related to user authentication.
    -   `components/`: Reusable UI components.
    -   `constants.ts`: Application-wide constants.
    -   `index.tsx`: The main entry point screen of the app.
    -   `interfaces.ts`: TypeScript interfaces for data structures.
    -   `main/`: Core application screens and features after login.
    -   `redux/`: Redux store setup, reducers, and actions.
    -   `src/`: Potentially utility functions or services.
    -   `supabase/`: Supabase client setup and related functions.
    -   `utils/`: General utility functions.
-   `assets/`: Static assets like images, fonts, and icons.
-   `components/`: May contain globally shared UI components (distinct from those in `app/components/`).
-   `global.css`: Global styles (if using NativeWind or similar).
-   `tailwind.config.js`: Configuration for Tailwind CSS (if used with NativeWind).
-   `app.json`: Expo app configuration file (name, icon, splash screen, plugins, etc.).
-   `babel.config.js`: Babel configuration for JavaScript transpilation.
-   `metro.config.js`: Metro bundler configuration.
-   `package.json`: Project dependencies and scripts.
-   `tsconfig.json`: TypeScript configuration.

## Key Components & Libraries

-   **React Native:** Base framework for building native mobile apps.
-   **Expo:** Platform and tools for building and deploying React Native apps.
-   **React Navigation:** For handling navigation between screens.
-   **Redux:** For state management.
-   **Supabase:** Used for backend integration (authentication, database, etc.).
-   **NativeWind/Tailwind CSS:** For styling (if `tailwind.config.js` and `global.css` are actively used).

## Contributing

[Details on contributing guidelines, code style, and pull request process can be added here.]
