import type { VercelRequest, VercelResponse } from "@vercel/node";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).end();

  try {
    const { secret } = await stripe.terminal.connectionTokens.create();
    res.json({ secret });
  } catch (error) {
    res.status(500).json({ error: "Failed to create connection token" });
  }
}