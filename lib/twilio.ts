import { toAustralianE164 } from "@/lib/generic-email";

function twilioConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim();
  if (!accountSid || !authToken || !serviceSid) return null;
  return { accountSid, authToken, serviceSid };
}

function authHeader(accountSid: string, authToken: string) {
  return `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
}

export async function sendVerificationSms(phone: string) {
  const config = twilioConfig();
  if (!config) {
    if (process.env.NODE_ENV === "development") {
      return { ok: true as const, devMode: true };
    }
    return { ok: false as const, error: "SMS verification is not configured." };
  }

  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${config.serviceSid}/Verifications`,
    {
      method: "POST",
      headers: {
        Authorization: authHeader(config.accountSid, config.authToken),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: toAustralianE164(phone),
        Channel: "sms",
      }),
    },
  );

  if (!response.ok) {
    console.error("Twilio Verify send failed:", response.status);
    return { ok: false as const, error: "The text message could not be sent." };
  }

  return { ok: true as const, devMode: false };
}

export async function checkVerificationSms(phone: string, code: string) {
  const cleaned = code.trim();
  const config = twilioConfig();
  if (!config) {
    return process.env.NODE_ENV === "development" && cleaned === "123456";
  }

  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${config.serviceSid}/VerificationCheck`,
    {
      method: "POST",
      headers: {
        Authorization: authHeader(config.accountSid, config.authToken),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: toAustralianE164(phone),
        Code: cleaned,
      }),
    },
  );

  if (!response.ok) return false;
  const payload = (await response.json()) as { status?: string };
  return payload.status === "approved";
}
