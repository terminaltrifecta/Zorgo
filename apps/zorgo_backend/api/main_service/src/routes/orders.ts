import express from "express";
import {
	Order,
	OrderItem,
	getOrder,
	resolveCustomerId,
	insertOrderItems,
} from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import {
	calculateOrderTotal,
	getAmountAlreadyPaid,
	getSettledCharges,
	getStripeAccountIdForLocation,
	orderTimeRequestedToDbTimestamptz,
} from "../../lib/utils";
import { refundChargeWithAmount } from "./refund";

const router = express.Router();

function setCors(res: express.Response) {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function parseOrderId(raw: string): number | null {
	const orderId = Number.parseInt(raw, 10);
	return Number.isFinite(orderId) && orderId > 0 ? orderId : null;
}





router.post("/:orderId/modify", async (req: any, res: any) => {
	setCors(res);
	return 400
});

router.options("/:orderId/modify", (_req, res) => {
	setCors(res);
	res.status(200).end();
});

export default router;
