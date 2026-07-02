import { z } from "zod";

const DEVICES = ["pos", "kds", "kiosk"] as const;
export const DeviceSchema = z.enum(DEVICES);
export type Device = z.infer<typeof DeviceSchema>;

const SOURCES = [
	...DEVICES,
	"restaurant_site",
	"developer_dashboard",
	"zorgo_site",
	"backend",
] as const;
export const SourceSchema = z.enum(SOURCES);
export type Source = z.infer<typeof SourceSchema>;


/** Used when a backend service needs to identify itself (e.g. pino label, payload context). */
const SERVICES = [
	"gateway",
	"main_service",
	"agent_service",
	"background_workers",
] as const;
export const ServiceSchema = z.enum(SERVICES);
export type Service = z.infer<typeof ServiceSchema>;
