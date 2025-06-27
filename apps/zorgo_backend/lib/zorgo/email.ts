import { Resend } from "resend";
import { supabase } from "./supabaseClient";
import { calculateCartPrice } from "./pricing";
import { formatInTimeZone } from "date-fns-tz";
import VercelInviteUserEmail from "../../email-templates/OrderConfirmationEmail";
import type { Order } from "./types";
import type { OrderedItemData } from "@zorgo/shared";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendConfirmationEmail({ order }: { order: Order }) {
  try {
    console.log("Sending confirmation email with params:", {
      to: order.customer.email,
      customerName: `${order.customer.first_name} ${order.customer.last_name}`,
      locationID: order.location.location_id,
      readyTime: order.readyTime,
      paymentStatus: "",
      franchiseId: order.franchise.franchise_id,
    });

    const formattedTime = formatInTimeZone(
      order.readyTime,
      "America/New_York",
      "hh:mm a MM/dd/yyyy"
    );

    const restaurantImage = order.franchise.receipt_image_url || null;

    // adapt items to OrderedItemData-like shape expected by template
    const emailItems = order.orderItems.map((item: any) => ({
      item_id: item.item_id,
      item_name: item.name, // extra property used by template
      price: item.price,
      quantity: item.quantity,
      comments: item.comments,
      modifications: item.modifications,
    })) as any as OrderedItemData[];

    const data = await resend.emails.send({
      from: `${order.franchise.name} <confirmation@zorgotech.com>`,
      to: order.customer.email,
      subject: "Order Confirmation",
      react: VercelInviteUserEmail({
        customerName: `${order.customer.first_name} ${order.customer.last_name}`,
        restaurantName: order.franchise.name,
        locationName: order.location.location_name,
        paymentStatus: "",
        orderItems: emailItems,
        readyTime: formattedTime,
        total: order.total,
        // restaurantImage: restaurantImage // for when you implement it
      }),
    });

    console.log("Email sent successfully:", data);
    return data;
  } catch (error: any) {
    console.error("Error sending email:", error);
    throw error;
  }
}
