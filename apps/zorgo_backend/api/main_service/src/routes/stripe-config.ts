import express from "express";

const router = express.Router();

// Health check for this specific route
router.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "stripe-config",
		timestamp: new Date().toISOString(),
	});
});

// Get Stripe publishable key endpoint
router.get("/", async (req: any, res: any) => {
	// Development CORS
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY;

		if (!stripePublishableKey) {
			res.status(500).json({
				error: "Stripe publishable key is not configured on the server",
			});
			return;
		}

		res.json({
			publishableKey: stripePublishableKey,
		});
	} catch (error: any) {
		console.error("Stripe config error:", error);
		res.status(500).json({
			error: "Failed to get Stripe configuration",
			details: error.message,
		});
	}
});

// OPTIONS handler for CORS
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;

