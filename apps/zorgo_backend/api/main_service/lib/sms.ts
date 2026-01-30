import { getTwilioClient, supabase } from "./clients";

// GSM-7 character set for detecting single-segment messages
const GSM_CHARSET =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1B\f^{}\\[~]|€ !\"#%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";

/**
 * Checks if message uses only GSM-7 characters
 * GSM-7 = 160 char limit, Unicode (emoji/special) = 70 char limit
 */
function isGsmEncoding(text: string): boolean {
  for (const char of text) {
    if (!GSM_CHARSET.includes(char)) return false;
  }
  return true;
}

/**
 * Validates message length against Twilio's cost cliff
 * Returns safe: true if message won't incur multi-segment pricing
 */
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

/**
 * Fetches the Twilio phone number for a given franchise from franchise_info table
 */
async function getFranchiseTwilioNumber(
  franchiseId: number
): Promise<string | null> {
  const { data, error } = await supabase
    .from("franchise_info")
    .select("twilio_phone_number")
    .eq("franchise_id", franchiseId)
    .single();

  if (error || !data?.twilio_phone_number) {
    console.error(
      `[SMS] No Twilio number found for franchise ${franchiseId}:`,
      error?.message
    );
    return null;
  }

  return data.twilio_phone_number;
}

export interface SendSmsOptions {
  franchiseId: number;
  to: string;
  body: string;
  force?: boolean; // Bypass cost safety check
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

/**
 * Sends an SMS message from a franchise's Twilio number
 * Includes cost safety checks to prevent multi-segment charges
 */
export async function sendFranchiseSms({
  franchiseId,
  to,
  body,
  force = false,
}: SendSmsOptions): Promise<SendSmsResult> {
  // 1. Validate message cost
  const costCheck = validateMessageCost(body);

  if (!costCheck.safe && !force) {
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

  // 2. Get franchise's Twilio number
  const fromNumber = await getFranchiseTwilioNumber(franchiseId);
  if (!fromNumber) {
    return {
      success: false,
      error: `No Twilio number configured for franchise: ${franchiseId}`,
    };
  }

  // 3. Send the message
  try {
    const client = getTwilioClient();
    const message = await client.messages.create({
      body,
      from: fromNumber,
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
