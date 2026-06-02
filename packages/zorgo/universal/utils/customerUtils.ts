import { supabase } from './supabase';
import type { Customer } from '../interfaces';

interface CustomerRow {
	customer_id: number;
	first_name: string | null;
	last_name: string | null;
	phone_number: string | number | null;
	email: string | null;
	allow_marketing: boolean | null;
}

export async function getCustomer(phone: string): Promise<Customer | null> {
	const { data, error } = await supabase
		.from("customers")
		.select("*")
		.eq("phone_number", phone)
		.limit(1)
		.single();
	if (error) {
		console.log("Error fetching customer:", error);
		return null;
	}

	return data as Customer;
}


/**
 * AND-combined search across customers. All provided fields must match.
 * Any empty/undefined field is ignored. Returns up to 20 results.
 */
export async function searchCustomers(filters: {
	firstName?: string;
	phone?: string;
	email?: string;
}): Promise<Customer[]> {
	let query = supabase.from('customers').select('*').limit(20);

	if (filters.firstName?.trim()) {
		const term = filters.firstName.trim();
		query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%`);
	}
	if (filters.phone?.trim()) {
		const digits = filters.phone.replace(/\D/g, '');
		if (digits) query = query.filter('phone_number::text', 'ilike', `%${digits}%`);
	}
	if (filters.email?.trim()) {
		query = query.ilike('email', `%${filters.email.trim()}%`);
	}

	const { data, error } = await query;
	if (error) return [];

	return (data as CustomerRow[] || []).map((row) => ({
		customer_id: row.customer_id,
		first_name: row.first_name ?? '',
		last_name: row.last_name ?? '',
		phone: row.phone_number?.toString() ?? '',
		email: row.email ?? undefined,
		allow_marketing: row.allow_marketing ?? false,
	}));
}
