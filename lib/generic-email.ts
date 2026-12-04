const GENERIC_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.com.au",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "icloud.com",
  "me.com",
  "msn.com",
  "bigpond.com",
  "bigpond.net.au",
  "optusnet.com.au",
];

export function isGenericEmail(email: string) {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return GENERIC_DOMAINS.includes(domain);
}

export function toAustralianE164(phone: string) {
  const trimmed = phone.trim();
  if (trimmed.startsWith("+")) {
    return `+${trimmed.replace(/\D/g, "")}`;
  }

  const digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("61")) return `+${digits}`;
  if (digits.startsWith("0")) return `+61${digits.slice(1)}`;
  return `+61${digits}`;
}
