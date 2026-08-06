import { Hono } from "hono";
import {
	runHealthChecks,
	checkEnvVars,
	getBackendPostgresPool,
	type HealthCheckDef,
} from "@zorgo/backend";
import { supabase } from "../lib/clients";
import type { AppEnv } from "./middleware/auth";

const healthChecks: HealthCheckDef[] = [
	{
		name: "postgres",
		critical: true,
		check: async () => {
			await getBackendPostgresPool().query("SELECT 1");
		},
	},
	{
		name: "supabase",
		critical: true,
		check: async () => {
			const { error } = await supabase.from("locations").select("location_id").limit(1);
			if (error) throw error;
		},
	},
	{
		name: "stripe_key",
		critical: false,
		check: checkEnvVars("STRIPE_SECRET_KEY"),
	},
	{
		name: "resend_key",
		critical: false,
		check: checkEnvVars("RESEND_API_KEY"),
	},
	{
		name: "twilio_keys",
		critical: false,
		check: checkEnvVars(
			"TWILIO_API_KEY_SID",
			"TWILIO_API_KEY_SECRET",
			"TWILIO_ACCOUNT_SID",
			"TWILIO_MESSAGING_SERVICE_SID",
			"TWILIO_AUTH_TOKEN",
		),
	},
];

export const healthApp = new Hono<AppEnv>();

healthApp.get("/health", async (c) => {
	const { httpStatus, body } = await runHealthChecks(
		"main-api-service",
		healthChecks,
		{ agent_service: process.env.AGENT_SERVICE_URL },
	);
	return c.json(body, httpStatus as any);
});
