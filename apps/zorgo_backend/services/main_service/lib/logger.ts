import pino from "pino";

// Lives here, not in src/server.ts, so lib/ can log without importing the module that calls serve().
export const log = pino({
	level: process.env.LOG_LEVEL ?? "info",
	...((process.env.NODE_ENV ?? "development") === "development" && {
		transport: { target: "pino-pretty" },
	}),
});
