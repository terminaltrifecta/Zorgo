import type { IntegrationProvider } from "../../universal/interfaces";
import { createBackendSupabase } from "../supabase";
import { decryptSecret, encryptSecret } from "./crypto";
import { refreshAccessToken as refreshSquare } from "./square/oauth";

const supabase = createBackendSupabase("zorgo-integrations");
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

// Refresh is the one piece of token handling that is provider-specific; storage
// and encryption are not. A new provider adds a key here.
const refreshers: Record<IntegrationProvider, (refreshToken: string) => Promise<{
	accessToken: string;
	refreshToken: string;
	expiresAt: string;
}>> = { square: refreshSquare };

export interface ConnectionTokens {
	id: number;
	provider: IntegrationProvider;
	access_token: string;
	refresh_token: string;
	token_expires_at: string | null;
}

// Returns a usable access token, refreshing + persisting when it's within the
// buffer of expiry. A null expiry means "unknown" — we use the token as-is
// rather than refreshing on every call.
export async function activeAccessToken(connection: ConnectionTokens): Promise<string> {
	const expiresAt = connection.token_expires_at ? new Date(connection.token_expires_at).getTime() : null;
	if (expiresAt === null || expiresAt - Date.now() > REFRESH_BUFFER_MS) {
		return decryptSecret(connection.access_token);
	}

	const t = await refreshers[connection.provider](decryptSecret(connection.refresh_token));
	const { error } = await supabase
		.from("integration_connections")
		.update({
			access_token: encryptSecret(t.accessToken),
			refresh_token: encryptSecret(t.refreshToken),
			token_expires_at: t.expiresAt,
			updated_at: new Date().toISOString(),
		})
		.eq("id", connection.id);
	if (error) throw new Error(`Failed to persist refreshed Square token: ${error.message}`);
	return t.accessToken;
}
