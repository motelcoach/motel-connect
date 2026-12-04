"use server";

import {
  abrMessage,
  businessesFromAbrPayload,
  digitsOnly,
  isValidAbn,
  parseAbrBody,
  type AbrBusiness,
} from "@/lib/abr";

export type AbrLookupResult =
  | {
      ok: true;
      source: "abr" | "local";
      results: AbrBusiness[];
      notice: string | null;
    }
  | { ok: false; error: string };

function localAbnResult(abn: string): AbrLookupResult {
  return {
    ok: true,
    source: "local",
    notice:
      "ABR_GUID is not set, so this ABN was checked with the Australian checksum only. Add ABR_GUID to confirm the registered entity name.",
    results: [
      {
        abn,
        name: "ABN checksum verified",
        state: null,
        postcode: null,
        status: "Unconfirmed",
      },
    ],
  };
}

async function readAbr(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json, application/xml, text/xml, */*" },
    signal: AbortSignal.timeout(10000),
  });
  const body = await response.text();

  if (!response.ok) {
    throw new Error("The Australian Business Register did not respond.");
  }

  return parseAbrBody(body);
}

export async function lookupAustralianBusiness(
  query: string,
): Promise<AbrLookupResult> {
  const trimmed = query.trim();
  const digits = digitsOnly(trimmed);
  const lookingUpAbn = digits.length === 11 && digits.length === trimmed.replace(/\s/g, "").length;

  if (!trimmed || trimmed.length < 2) {
    return { ok: false, error: "Enter a motel name or an 11-digit ABN." };
  }

  if (lookingUpAbn && !isValidAbn(digits)) {
    return { ok: false, error: "That ABN does not pass the Australian checksum." };
  }

  const guid = process.env.ABR_GUID?.trim();
  if (!guid) {
    if (lookingUpAbn) return localAbnResult(digits);
    return {
      ok: true,
      source: "local",
      results: [],
      notice:
        "Name search uses the Australian Business Register and needs ABR_GUID. Enter an 11-digit ABN to block an employer now.",
    };
  }

  const jsonUrl = lookingUpAbn
    ? `https://abr.business.gov.au/json/AbnDetails.aspx?abn=${digits}&callback=callback&guid=${encodeURIComponent(guid)}`
    : `https://abr.business.gov.au/json/MatchingNames.aspx?name=${encodeURIComponent(trimmed)}&maxResults=8&callback=callback&guid=${encodeURIComponent(guid)}`;

  try {
    let payload = await readAbr(jsonUrl);
    let results = businessesFromAbrPayload(payload);

    if (results.length === 0) {
      const xmlUrl = lookingUpAbn
        ? `https://abr.business.gov.au/abrxmlsearch/AbrXmlSearch.asmx/SearchByABNv201408?searchString=${digits}&includeHistoricalDetails=N&authenticationGuid=${encodeURIComponent(guid)}`
        : `https://abr.business.gov.au/abrxmlsearch/AbrXmlSearch.asmx/ABRSearchByNameSimpleProtocol?name=${encodeURIComponent(trimmed)}&authenticationGuid=${encodeURIComponent(guid)}&searchWidth=typical&minimumScore=0&maxSearchResults=8`;
      payload = await readAbr(xmlUrl);
      results = businessesFromAbrPayload(payload);
    }

    const message = abrMessage(payload);
    if (/guid/i.test(message ?? "")) {
      return {
        ok: false,
        error: "ABR_GUID was not accepted by the Australian Business Register.",
      };
    }

    if (results.length === 0 && lookingUpAbn) {
      return localAbnResult(digits);
    }

    return {
      ok: true,
      source: "abr",
      results,
      notice: results.length === 0 ? "No matching businesses were found." : null,
    };
  } catch (error) {
    console.error("ABR lookup failed:", error instanceof Error ? error.message : error);
    if (lookingUpAbn && isValidAbn(digits)) return localAbnResult(digits);
    return {
      ok: false,
      error: "The Australian Business Register did not respond. Try the 11-digit ABN.",
    };
  }
}
