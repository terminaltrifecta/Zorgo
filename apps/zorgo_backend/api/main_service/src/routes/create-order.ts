// this endpoint is called to create a "temporary" order in the database before an order is charged.
// for pos orders, they will be visible after this endpoint is hit, whereas for kiosk & website
// orders, they will be visible after the charge is fulfilled (webhook endpoint)

import express from "express";
import { processNewOrder } from "../../lib/utils";
import { Order, Charge, Platforms } from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import { updateCustomerBehaviorTraits } from "@zorgo/backend/messaging";
import { notifyZorgoEvent } from "../../lib/notifyZorgoEvent";
import { linkAnonToCustomer } from "../../lib/utils";

const router = express.Router();

// Health check for this specific route
router.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "create-payment-intent",
		timestamp: new Date().toISOString(),
	});
});
// Create payment intent endpoint
router.post("/", async (req: any, res: any) => {
	// Development CORS
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		console.log("Received request body:", req.body);

		const {
			order,
			anonymous_id,
			franchise_id,
			diagnosticContext,
		}: {
			order: Order;
			anonymous_id?: string;
			franchise_id?: string;
			diagnosticContext?: {
				diagnostic_run_id?: string;
				diagnostic_command_id?: string;
				device_id?: string | number;
			};
		} = req.body;

		if (!order) {
			res.status(400).json({ error: "Missing order in request body" });
			return;
		}

		if (!order.location_id) {
			res.status(400).json({ error: "Missing location_id in order" });
			return;
		}

		if (!order.items || order.items.length === 0) {
			res.status(400).json({ error: "Order must contain items" });
			return;
		}

		try {
			const isPos = req.auth?.platform === Platforms.Pos;

			const isCatering = isCateringOrder(order, categories);

			if (isCatering) {
				notifyZorgoEvent(
					"catering_order.requested",
					Number(franchise_id),
					{
						order_id: order.order_id,
						location_id: order.location_id,
						franchise_id: Number(franchise_id),
					},
					order.location_id,
				);
			}
				
			const processedOrder = await processNewOrder(order, supabase, { staging: isPos, is_catering: isCatering });
			const customerId = String(processedOrder.customer.customer_id);
			const orderId = processedOrder.order_id;

			// updates customer record
			updateCustomerBehaviorTraits(
				supabase,
				order.location_id,
				Number(processedOrder.customer.customer_id),
				new Date(processedOrder.time_placed),
				processedOrder.subtotal
			).catch((err => {
				console.error(`[UPDATE_CUSTOMER_BEHAVIOR_TRAITS] Error updating customer behavior traits: ${err.message}`);
			}))

			// link anonymous ID to customer ID
			// do not make this async because it will
			// slow down customer payment
			if (anonymous_id) {
				linkAnonToCustomer({
					client: supabase,
					anonId: anonymous_id,
					customerId: Number(customerId),
					locationId: Number(order.location_id),
				}).catch((err => {
					console.error(`[LINK_ANON_TO_CUSTOMER] Error linking anonymous ID ${anonymous_id} to customer ID ${customerId}: ${err.message}`);
				}))
			}



			trackServerInteraction(
				supabase,
				"order_placed",
				"website",
				{
					order_id: orderId,
					customer_id: customerId,
					anonymous_id: anonymous_id || undefined,
				},
				{
					anonymous_id: anonymous_id || undefined,
					customer_id: customerId,
					franchise_id: franchise_id || undefined,
					location_id: order.location_id || undefined,
				},
			);

			if (franchise_id) {
				notifyZorgoEvent("order.placed", Number(franchise_id), {
					order_id: orderId,
					location_id: order.location_id,
					customer_id: customerId,
					anonymous_id: anonymous_id || undefined,
				});
			}

			const orderCharge: Charge = {
				order_id: orderId,
				total: processedOrder.total ?? 0,
				subtotal: processedOrder.subtotal ?? 0,
				tax: processedOrder.tax ?? 0,
				service_fee: processedOrder.service_fee,
				discount: processedOrder.discount,
			};

			res.json({
				orderId: orderId,
				isCatering,
				charge: orderCharge,
			});
		} catch (err: any) {
			console.error("Order creation error:", err.message);
			res.status(500).json({ error: err.message });
		}
	} catch (error: any) {
		console.error("Payment intent creation error:", error);
		res.status(500).json({
			error: "Failed to create payment intent",
			details: error.message,
		});
	}
});

// OPTIONS handler for CORS
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
