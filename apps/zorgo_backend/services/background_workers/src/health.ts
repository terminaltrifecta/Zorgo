import express from "express";
import {
	runHealthChecks,
	checkEnvVars,
	getBackendPostgresPool,
	type HealthCheckDef,
} from "@zorgo/backend";
import { supabase } from "./lib/supabase";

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
		critical: false,
		check: async () => {
			const { error } = await supabase
				.from("locations")
				.select("location_id")
				.limit(1);
			if (error) throw error;
		},
	},
	{
		name: "twilio_keys",
		critical: false,
		check: checkEnvVars(
			"TWILIO_API_KEY_SID",
			"TWILIO_API_KEY_SECRET",
			"TWILIO_ACCOUNT_SID",
			"TWILIO_MESSAGING_SERVICE_SID",
		),
	},
	{
		name: "resend_key",
		critical: false,
		check: checkEnvVars("RESEND_API_KEY"),
	},
];

export const healthRouter = express.Router();

healthRouter.get("/health", async (_req, res) => {
	const { httpStatus, body } = await runHealthChecks(
		"background-workers",
		healthChecks,
		{ ml_api: process.env.ML_API_BASE_URL },
	);
	res.status(httpStatus).json(body);
});
