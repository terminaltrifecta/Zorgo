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
export * from "./brandingSchema";
export * from "./types/props";
export * from "./types/sources";

// =================================================================
// Stores (Zustand)
// =================================================================
export * from "./store";

// =================================================================
// Utils
// =================================================================
export * from "./utils";
export * from "./lib";

// =================================================================
// Zod Schemas (Database validation layers)
// =================================================================
export * from "./schemas";
export * from "./franchiseFeatureConfigs";
export * from "./capabilities";
// ponytail: deviceHealth + posHealthChecks removed from index; direct-path imports
// in native/* still work until ZOR-280 deletes the files entirely.
export * from "./diagnosticSchemas";

// =================================================================
// Messaging schemas (Personal Marketer / SMS blasts)
// =================================================================
export * from "./messagingSchemas";

// =================================================================
// Agent schemas (Zorgo Agent skill system)
// =================================================================
export * from "./agentSchemas";
export * from "./agentRegistry";

// =================================================================
// Zorgo domain events (cross-service registry for routing to agent skills)
// =================================================================
export * from "./zorgoEvents";

// =================================================================
// Logging v2 (createLog + event catalog)
// =================================================================
export * from "./log";
