import express from "express";
import {
	runHealthChecks,
	checkEnvVars,
	getBackendPostgresPool,
	type HealthCheckDef,
} from "@zorgo/backend";
import { supabase } from "../lib/clients";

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
				.from("agent_skill_config")
				.select("franchise_id, skill_id")
				.limit(1);
			if (error) throw error;
		},
	},
	{
		name: "internal_secret",
		critical: false,
		check: checkEnvVars("ZORGO_INTERNAL_SERVICE_SECRET"),
	},
	{
		name: "notification_keys",
		critical: false,
		check: checkEnvVars("RESEND_API_KEY", "ZORGO_SITE_URL"),
	},
	{
		name: "twilio_keys",
		critical: false,
		check: checkEnvVars("TWILIO_ACCOUNT_SID", "TWILIO_MESSAGING_SERVICE_SID"),
	},
];

export const healthRouter = express.Router();

healthRouter.get("/health", async (_req, res) => {
	const { httpStatus, body } = await runHealthChecks(
		"agent-service",
		healthChecks,
	);
	res.status(httpStatus).json(body);
});
