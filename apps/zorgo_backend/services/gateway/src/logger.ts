import pino from "pino";
import { createBackendLog } from "@zorgo/backend/log";

export const log = pino({
	level: process.env.LOG_LEVEL ?? "info",
	...(process.env.NODE_ENV === "development" && { transport: { target: "pino-pretty" } }),
});

// Named `event` (not `log`) because `log` is taken by the pino instance above.
// All structured event-catalog logging goes through this.
export const event = createBackendLog("gateway", log);
