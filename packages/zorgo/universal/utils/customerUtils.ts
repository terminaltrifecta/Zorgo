import { supabase } from "./supabase";
import { apiFetch } from "./misc";
import type { Customer } from "../interfaces";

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
 * Search customers scoped to the authenticated device's franchise.
 * Delegates to GET /customers on the main service — franchise filtering
 * and phone normalisation are handled server-side.
 *
 * All filters are optional; any empty/undefined field is ignored.
 * Returns up to 50 results (server default).
 */
export async function searchCustomers(filters: {
	name?: string;
	phone?: string;
	email?: string;
}): Promise<Customer[]> {
	const params = new URLSearchParams();

	// set first and last name
	if (filters.name?.trim()) {
		const nameParts = filters.name.trim().split(/\s+/);
		if (nameParts[0]) params.set("firstName", nameParts[0]);
		if (nameParts.length > 1) {
			const lastName = nameParts[nameParts.length - 1];
			if (lastName) params.set("lastName", lastName);
		}
	}

	if (filters.phone?.trim()) params.set("phone", filters.phone.trim());
	if (filters.email?.trim()) params.set("email", filters.email.trim());

	const res = await apiFetch(`/customers?${params}`);
	if (!res.ok) return [];

	const data: { customers: Customer[] } = await res.json();
	return data.customers ?? [];
}

export async function createCustomer(customer: Customer): Promise<Customer> {

	const response = await apiFetch('/customers/create', {
		method: 'POST',
		body: JSON.stringify(customer),
	});

	if (!response.ok) {
		throw new Error('Failed to create customer');
	}

	const data: Customer = await response.json();

	return data;
}

