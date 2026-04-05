/**
 * @zorgo - Shared utilities, types, stores, and components
 *
 * This package contains all shared code used across Zorgo apps:
 * - POS (Point of Sale)
 * - Kiosk
 * - Web
 * - Mobile App
 */

// =================================================================
// Constants
// =================================================================
export * from "./constants";

// =================================================================
// Types & Interfaces
// =================================================================
export * from "./interfaces";

// =================================================================
// Stores (Zustand)
// =================================================================
export * from "./store";

// =================================================================
// Utils
// =================================================================
export * from "./utils";

// =================================================================
// Zod Schemas (Database validation layers)
// =================================================================
export * from "./schemas";
export * from "./interactionEvents";
export * from "./deviceHealth";
export * from "./posHealthChecks";

// =================================================================
// Messaging schemas (Personal Marketer / SMS blasts)
// =================================================================
export * from "./messagingSchemas";
