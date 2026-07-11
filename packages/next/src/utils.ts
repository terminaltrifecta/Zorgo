import { ZORGO_API_BASE_URL } from "./cli";

export async function validateWebsiteSecretKey(value: string): Promise<boolean> {
    try {
        const res = await fetch(`${ZORGO_API_BASE_URL}/auth/site-token`, {
            method: "POST",
            headers: { "x-zorgo-site-secret": value },
        });
        return res.ok;
    } catch {
        return false;
    }
}

export async function validateStripePublicKey(key: string): Promise<boolean> {
    try {
        const res = await fetch(`${ZORGO_API_BASE_URL}/auth/validate-stripe-key`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publishableKey: key }),
        });
        if (!res.ok) return false;
        const { valid } = await res.json();
        return valid === true;
    } catch {
        return false;
    }
}

export function formatProjectName(value: string) {
    return value.toLowerCase().trim().replace(/ /g, "-");
}
