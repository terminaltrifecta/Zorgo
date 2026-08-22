import type { Customer } from "../../universal";

/** Every email component names itself once, in an exported `EMAIL_NAME` next to it — the
 * same string passed to `<EmailLayout label={EMAIL_NAME}>`, so the body kicker and the
 * subject can never drift apart. This just lays that name out: staff gets
 * `[location] name - customer`, customers just get `name` — no franchise name, no order
 * code, they don't need their own name read back to them or which restaurant it's from.
 */
export function emailSubject(params: {
	audience: "staff" | "customer";
	name: string;
	customerName?: string;
	location?: string | null;
}): string {
	const { audience, name, customerName, location } = params;
	if (audience === "customer") return name;
	const prefix = location ? `[${location}] ` : "";
	const suffix = customerName ? ` - ${customerName}` : "";
	return `${prefix}${name}${suffix}`;
}

export function customerDisplayName(customer: Pick<Customer, "first_name" | "last_name">): string {
	return [customer.first_name, customer.last_name].filter(Boolean).join(" ");
}
