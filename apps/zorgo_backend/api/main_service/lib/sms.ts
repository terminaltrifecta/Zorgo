import { getTwilioClientForSubaccount, supabase } from "./clients";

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

interface FranchiseTwilioConfig {
  subaccountSid: string;
  phoneNumber: string;
}

/**
 * Fetches Twilio config (subaccount SID + phone number) for a franchise
 */
async function getFranchiseTwilioConfig(
  franchiseId: number
): Promise<FranchiseTwilioConfig | null> {
  const { data, error } = await supabase
    .from("franchise_info")
    .select("twilio_sid, twilio_phone_number")
    .eq("franchise_id", franchiseId)
    .single();

  if (error || !data?.twilio_sid || !data?.twilio_phone_number) {
    console.error(
      `[SMS] Missing Twilio config for franchise ${franchiseId}:`,
      error?.message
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
 * Sends an SMS message from a franchise's Twilio subaccount
 * Uses master API keys + franchise subaccount SID for security
 */
export async function sendFranchiseSms({
  franchiseId,
  to,
  body,
  force = false,
}: SendSmsOptions): Promise<SendSmsResult> {
  // 1. Validate message cost
  const costCheck = validateMessageCost(body);
  console.log("costCheck: ", JSON.stringify(costCheck))

  if (!costCheck.safe && !force) {
    console.log("costCheck is not safe and force is false, returning error")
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

  // 2. Get franchise's Twilio config (subaccount SID + phone number)
  const config = await getFranchiseTwilioConfig(franchiseId);
  if (!config) {
    console.log("no config found for franchise: ", franchiseId)
    return {
      success: false,
      error: `No Twilio config found for franchise: ${franchiseId}`,
    };
  }

  // 3. Send message using master keys scoped to franchise subaccount
  try {
    console.log("about to send message using master keys scoped to franchise subaccount")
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
