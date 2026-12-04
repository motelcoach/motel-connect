const ABN_WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

export type AbrBusiness = {
  abn: string;
  name: string;
  state: string | null;
  postcode: string | null;
  status: string | null;
};

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function formatAbn(value: string) {
  const digits = digitsOnly(value);
  const match = digits.match(/^(\d{2})(\d{3})(\d{3})(\d{3})$/);
  return match ? `${match[1]} ${match[2]} ${match[3]} ${match[4]}` : digits;
}

/** Australian Business Number checksum. */
export function isValidAbn(value: string) {
  const digits = digitsOnly(value);
  if (!/^\d{11}$/.test(digits)) return false;

  const numbers = digits.split("").map(Number);
  numbers[0] -= 1;
  const total = numbers.reduce(
    (sum, digit, index) => sum + digit * ABN_WEIGHTS[index],
    0,
  );
  return total % 89 === 0;
}

export function parseAbrBody(body: string): unknown {
  const trimmed = body.trim();
  if (!trimmed) return {};

  if (trimmed.startsWith("<")) {
    return parseAbrXml(trimmed);
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("ABR response could not be parsed.");
  }

  return JSON.parse(trimmed.slice(start, end + 1)) as unknown;
}

function textBetween(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, "i"));
  return match?.[1]?.trim() || null;
}

function parseAbrXml(xml: string) {
  const records = xml.split(/<searchResultsRecord>/i).slice(1);
  if (records.length > 0) {
    return {
      Names: records.map((record) => ({
        Abn: textBetween(record, "identifierValue"),
        Name:
          textBetween(record, "organisationName") ??
          textBetween(record, "fullName"),
        State: textBetween(record, "stateCode"),
        Postcode: textBetween(record, "postcode"),
        AbnStatus: textBetween(record, "identifierStatus"),
      })),
    };
  }

  return {
    Abn: textBetween(xml, "identifierValue"),
    EntityName:
      textBetween(xml, "organisationName") ?? textBetween(xml, "fullName"),
    AddressState: textBetween(xml, "stateCode"),
    AddressPostcode: textBetween(xml, "postcode"),
    AbnStatus: textBetween(xml, "identifierStatus"),
    Message: textBetween(xml, "exceptionDescription") ?? "",
  };
}

function asList(value: unknown): Record<string, unknown>[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null,
    );
  }
  if (typeof value === "object") return [value as Record<string, unknown>];
  return [];
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function businessesFromAbrPayload(payload: unknown): AbrBusiness[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  const names = asList(record.Names);

  if (names.length > 0) {
    return names.flatMap((item) => {
      const abn = digitsOnly(text(item.Abn) ?? "");
      const name = text(item.Name);
      if (!isValidAbn(abn) || !name) return [];
      return [
        {
          abn,
          name,
          state: text(item.State),
          postcode: text(item.Postcode),
          status: item.IsCurrent === false ? "Not current" : "Active",
        },
      ];
    });
  }

  const abn = digitsOnly(text(record.Abn) ?? "");
  const businessNames = asList(record.BusinessName)
    .map((item) => text(item.Name) ?? text(item.organisationName))
    .filter((name): name is string => Boolean(name));
  const name = text(record.EntityName) ?? businessNames[0] ?? null;

  if (!isValidAbn(abn) || !name) return [];

  return [
    {
      abn,
      name,
      state: text(record.AddressState),
      postcode: text(record.AddressPostcode),
      status: text(record.AbnStatus),
    },
  ];
}

export function abrMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") return null;
  const message = text((payload as Record<string, unknown>).Message);
  return message;
}
