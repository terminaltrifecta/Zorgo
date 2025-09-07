import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sendConfirmationEmail } from "../../lib/zorgo/email";
import { getOrderDetails } from "../../lib/zorgo/order";

export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed, please use POST" });
    }

    try {
        const { order_id } = req.body;

        if (!order_id) {
            return res.status(400).json({ error: "Missing required field: order_id" });
        }

        const order = await getOrderDetails(order_id as number);

        await sendConfirmationEmail({ order });

        res.status(200).json({ message: "Receipt email sent successfully!" });
    } catch (error: any) {
        console.error("Error sending receipt email:", error);
        res.status(500).json({ error: "Failed to send receipt email", details: error.message });
    }
}
