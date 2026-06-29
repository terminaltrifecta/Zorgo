import { z } from "zod";
import { build } from "../define";

const Status = z.enum(["healthy", "degraded", "unhealthy", "offline"]);

export const device = build("device", {
	status_changed: z.object({
		from: Status.nullable(),
		to: Status,
		reason: z.string().nullable(),
	}),
	check_failed: z.object({
		check_key: z.string(),
		reason: z.string(),
	}),
	check_recovered: z.object({
		check_key: z.string(),
	}),
});
