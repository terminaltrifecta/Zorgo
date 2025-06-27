import { Resend } from "resend";
import { supabase } from "./supabaseClient";
import { calculateCartPrice } from "./pricing";
import { formatInTimeZone } from "date-fns-tz";
import VercelInviteUserEmail from "@zorgo/shared/src/email-templates/OrderConfirmationEmail";
import { OrderedItemData } from "@zorgo/shared";

const resend = new Resend(process.env.RESEND_API_KEY);

interface SendEmailParams {
    to: string;
    customerName: string;
    locationID: number;
    orderItems: OrderedItemData[];
    readyTime: string;
    paymentStatus: string;
    franchiseId: string;
}

export async function sendConfirmationEmail({
    to,
    customerName,
    locationID,
    orderItems,
    readyTime,
    paymentStatus,
    franchiseId,
}: SendEmailParams) {
    try {
        console.log("Sending confirmation email with params:", {
            to,
            customerName,
            locationID,
            readyTime,
            paymentStatus,
            franchiseId,
        });

        const { data: franchiseData, error: franchiseError } = await supabase
            .from("franchise")
            .select("name")
            .eq("franchise_id", franchiseId)
            .single();

        if (franchiseError) {
            throw new Error(`Error fetching franchise name: ${franchiseError.message}`);
        }

        const restaurantName = franchiseData?.name || "Franchise Name Not Found";

        const { data: locationData, error: locationError } = await supabase
            .from("locations")
            .select("location_name")
            .eq("location_id", locationID)
            .single();

        if (locationError) {
            throw new Error(`Error fetching location name: ${locationError.message}`);
        }

        const locationName = locationData?.location_name || "Location Name Not Found";

        const total = await calculateCartPrice(supabase, orderItems, parseInt(franchiseId));

        const formattedTime = formatInTimeZone(readyTime, 'America/New_York', "hh:mm a MM/dd/yyyy");

        const data = await resend.emails.send({
            from: `${restaurantName} <confirmation@zorgotech.com>`,
            to: to,
            subject: "Order Confirmation",
            react: VercelInviteUserEmail({
                customerName: customerName,
                restaurantName: restaurantName,
                locationName: locationName,
                paymentStatus: paymentStatus,
                orderItems: orderItems,
                readyTime: formattedTime,
                total: total
            }),
        });

        console.log("Email sent successfully:", data);
        return data;
    } catch (error: any) {
        console.error("Error sending email:", error);
        throw error;
    }
}
