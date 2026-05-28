import twilio from "twilio";
import { createBackendSupabase } from "../supabase";

const supabase = createBackendSupabase("zorgo-backend-messaging");

// GSM-7 character set for detecting single-segment messages
const GSM_CHARSET =
	"@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1B\f^{}\\[~]|€ !\"#%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";

const twilioApiKeySid = process.env.TWILIO_API_KEY_SID;
const twilioApiKeySecret = process.env.TWILIO_API_KEY_SECRET;

function isGsmEncoding(text: string): boolean {
	for (const char of text) {
		if (!GSM_CHARSET.includes(char)) return false;
	}
	return true;
}

function getTwilioClientForSubaccount(subaccountSid: string) {
	if (!twilioApiKeySid || !twilioApiKeySecret) {
		throw new Error("Missing TWILIO_API_KEY_SID or TWILIO_API_KEY_SECRET");
	}
	return twilio(twilioApiKeySid, twilioApiKeySecret, {
		accountSid: subaccountSid,
	});
}

export function validateMessageCost(body: string): {
	safe: boolean;
	charCount: number;
	limit: number;
	reason?: string;
} {
	const isGsm = isGsmEncoding(body);
	const limit = isGsm ? 160 : 70;
	const charCount = body.length;

	if (charCount > limit) {
		return {
			safe: false,
			charCount,
			limit,
			reason: `Message (${charCount} chars) exceeds ${limit}-char limit. This will cost ${Math.ceil(charCount / limit)}x the base rate.`,
		};
	}

	return { safe: true, charCount, limit };
}

interface FranchiseTwilioConfig {
	subaccountSid: string;
	phoneNumber: string;
}

async function getFranchiseTwilioConfig(
	franchiseId: number,
): Promise<FranchiseTwilioConfig | null> {
	const { data, error } = await supabase
		.from("franchise_info")
		.select("twilio_sid, twilio_phone_number")
		.eq("franchise_id", franchiseId)
		.single();

	if (error || !data?.twilio_sid || !data?.twilio_phone_number) {
		console.error(
			`[SMS] Missing Twilio config for franchise ${franchiseId}:`,
			error?.message,
		);
		return null;
	}

	return {
		subaccountSid: data.twilio_sid,
		phoneNumber: data.twilio_phone_number,
	};
}

export interface SendSmsOptions {
	franchiseId: number;
	to: string;
	body: string;
	force?: boolean;
}

export interface SendSmsResult {
	success: boolean;
	sid?: string;
	status?: string;
	error?: string;
	costInfo?: {
		charCount: number;
		limit: number;
		segments: number;
	};
}

export async function sendFranchiseSms({
	franchiseId,
	to,
	body,
	force = false,
}: SendSmsOptions): Promise<SendSmsResult> {
	const costCheck = validateMessageCost(body);
	console.log("costCheck: ", JSON.stringify(costCheck));

	if (!costCheck.safe && !force) {
		console.log("costCheck is not safe and force is false, returning error");
		return {
			success: false,
			error: `COST_SAFETY: ${costCheck.reason}`,
			costInfo: {
				charCount: costCheck.charCount,
				limit: costCheck.limit,
				segments: Math.ceil(costCheck.charCount / costCheck.limit),
			},
		};
	}

	const config = await getFranchiseTwilioConfig(franchiseId);
	if (!config) {
		console.log("no config found for franchise: ", franchiseId);
		return {
			success: false,
			error: `No Twilio config found for franchise: ${franchiseId}`,
		};
	}

	try {
		console.log(
			"about to send message using master keys scoped to franchise subaccount",
		);
		const client = getTwilioClientForSubaccount(config.subaccountSid);
		const message = await client.messages.create({
			body,
			from: config.phoneNumber,
			to,
		});

		console.log(`[SMS] Sent to ${to} (SID: ${message.sid})`);

		return {
			success: true,
			sid: message.sid,
			status: message.status,
			costInfo: {
				charCount: costCheck.charCount,
				limit: costCheck.limit,
				segments: Math.ceil(costCheck.charCount / costCheck.limit) || 1,
			},
		};
	} catch (error: any) {
		console.error("[SMS] Twilio error:", error.message);
		return {
			success: false,
			error: error.message,
		};
	}
}
