import { Customer, CustomerSchema, MarketingChannel } from "../../../universal";
import { createBackendSupabase } from "../../supabase";

const supabase = createBackendSupabase("zorgo-backend-messaging");

/**
 * Returns every customer of a franchise who has a phone number, annotated with
 * current SMS marketing consent. Per-customer strategy `evaluate()` is
 * responsible for deciding whether each candidate is a good fit.
 */
export async function listCandidateCustomers(params: {
	franchiseId: number;
	channel?: MarketingChannel;
}): Promise<Customer[]> {
	const channel = params.channel ?? "sms"; // Default channel to sms for now.

	const { data: customers, error: customerError } = await supabase
		.from("marketing_consent")
		.select("customer_id, customers(first_name, last_name, phone_number, email)")
		.eq("channel", channel)
		.eq("franchise_id", params.franchiseId)
		.eq("status", "subscribed");

	if (customerError) {
		console.error("[TARGETING] Failed to fetch customer IDs:", customerError);
		return [];
	}

	if (!customers) {
		console.error("[TARGETING] No customer IDs found");
		return [];
	}

	const parsedCustomers = CustomerSchema.array().parse(
		customers.flatMap((row) => {

			
			console.log("row.customers", JSON.stringify(row.customers, null, 2));
			
			const customer = row.customers as any;
			
			const phone = String(customer.phone_number);
			if (!phone) return [];

			return [
				{
					customer_id: row.customer_id,
					first_name: customer?.first_name,
					last_name: customer?.last_name,
					phone,
					email: customer?.email,
					allow_marketing: true, // since query only includes subscribed customers
				},
			];
		}),
	);

	return parsedCustomers as Customer[];
}
