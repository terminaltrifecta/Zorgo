import type { Customer } from "@zorgo/universal";
import { supabase } from "./clients";
import { cached } from "./cache";

const CUSTOMER_TTL = 60 * 10; // 10 minutes

export function fetchCustomer(phone: string): Promise<Customer | null> {
	return cached(`customer:${phone}`, CUSTOMER_TTL, async () => {
		const { data, error } = await supabase
			.from("customers")
			.select("*")
			.eq("phone_number", phone)
			.limit(1)
			.single();
		if (error) return null;
		return data as Customer;
	});
}
