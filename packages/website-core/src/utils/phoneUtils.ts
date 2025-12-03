/**
 * Formats phone number for Stripe billing details
 * Assumes US phone numbers: adds +1 prefix if 10 digits, + prefix if 11 digits
 */
export function formatPhoneForStripe(phone: string): string {
	if (phone.length === 11) {
		return `+${phone}`;
	}
	return `+1${phone}`;
}

