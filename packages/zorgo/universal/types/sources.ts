export const DEVICES = ["pos", "kds", "kiosk"] as const;

export const SOURCES = [...DEVICES, "restaurant_site", "developer_dashboard", "zorgo_site", "backend"]

/**
 * Used for details of backend when needed
 */
export const SERVICES = ["gateway", "main_service", "agent_service", "background_workers"] as const; 