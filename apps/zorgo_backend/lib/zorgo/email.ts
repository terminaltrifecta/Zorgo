import { Resend } from "resend";
import { supabase } from "./supabaseClient";
import { calculateCartPrice } from "./pricing";
import { formatInTimeZone } from "date-fns-tz";
import VercelInviteUserEmail from "../../email-templates/OrderConfirmationEmail";
import type { Order } from "./types";
import type { OrderedItemData } from "@zorgo/shared";
import { getOrderDetailsStaging } from "./order";

// Initialize Resend only if API key exists
let resend: Resend | null = null;
if (process.env.RESEND_API_KEY) {
  resend = new Resend(process.env.RESEND_API_KEY);
}

export async function sendConfirmationEmailStaging(
  orderId: number
): Promise<{ success: boolean; error?: string; data?: any }> {
  try {
    // Check if Resend is properly initialized
    if (!resend) {
      console.warn("Resend API key not configured - skipping email sending");
      return { success: false, error: "Email service not configured" };
    }

    // Get order details from staging schema
    const orderData = await getOrderDetailsStaging(orderId);

    console.log("Sending confirmation email for staging order:", orderId);

    // For now, return success without actually sending email
    // This can be enhanced later to format the email with the new schema structure
    console.log(
      "Email sending logic for staging order - implementation needed"
    );

    return {
      success: true,
      data: { message: "Staging email functionality placeholder" },
    };
  } catch (error: any) {
    console.error("Error sending staging email:", error);
    return { success: false, error: error.message };
  }
}

export async function sendConfirmationEmail({
  order,
}: {
  order: Order;
}): Promise<{ success: boolean; error?: string; data?: any }> {
  try {
    // Check if Resend is properly initialized
    if (!resend) {
      console.warn("Resend API key not configured - skipping email sending");
      return { success: false, error: "Email service not configured" };
    }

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
    return { success: true, data };
  } catch (error: any) {
    console.error("Error sending email:", error);
    // Don't throw the error - just log it and return failure status
    return { success: false, error: error.message };
  }
}
