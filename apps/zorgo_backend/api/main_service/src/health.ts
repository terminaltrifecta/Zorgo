import express from "express";
import {
	runHealthChecks,
	checkEnvVars,
	getBackendPostgresPool,
	type HealthCheckDef,
} from "@zorgo/backend";
import { supabase, redis } from "../lib/clients";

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
			const { error } = await supabase
				.from("locations")
				.select("location_id")
				.limit(1);
			if (error) throw error;
		},
	},
	{
		name: "redis",
		critical: false,
		check: async () => {
			await redis.ping();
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
		check: checkEnvVars("TWILIO_API_KEY_SID", "TWILIO_API_KEY_SECRET"),
	},
];

export const healthRouter = express.Router();

healthRouter.get("/health", async (_req, res) => {
	const { httpStatus, body } = await runHealthChecks(
		"main-api-service",
		healthChecks,
		{ agent_service: process.env.AGENT_SERVICE_URL },
	);
	res.status(httpStatus).json(body);
});
