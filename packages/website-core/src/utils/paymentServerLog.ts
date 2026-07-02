"use server";

// Executes on the server (Cloudflare Worker) even though it's called from client
// components — output lands in Cloudflare observability logs, never the browser console.
export async function logPaymentServerEvent(event: string, details?: Record<string, unknown>) {
	console.log(`[payment] ${event}`, details ?? {});
}
