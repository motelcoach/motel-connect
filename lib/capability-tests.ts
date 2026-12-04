export const CAPABILITY_CATALOG = [
  {
    slug: "motel-capability",
    title: "Motel Capability Test",
    description: "General motel operations and guest problem-solving.",
    minutes: 15,
    targetQuestions: 20,
    shortLabel: "Motel Capability",
    study: [
      "A late guest still needs a clear time, a seat, and a room that is actually ready.",
      "A short till is recounted and told to the owner the same day.",
      "Extra people on a booking are explained and written onto the reservation.",
    ],
  },
  {
    slug: "motel-administration",
    title: "Motel Administration Capability Test",
    description: "Front-office admin, trust and till balancing, and reservations.",
    minutes: 12,
    targetQuestions: "15–20",
    shortLabel: "Administration",
    study: [
      "Company room charges and guest extras belong on separate folios.",
      "A walk-in needs a name, an agreed rate, and a reservation the next shift can see.",
      "Close the day only after the till and the folios agree.",
    ],
  },
  {
    slug: "pnl-capability",
    title: "P&L Capability Test",
    description: "Occupancy, ADR, RevPAR, wage cost, and a motel profit and loss.",
    minutes: 15,
    targetQuestions: "15–20",
    shortLabel: "P&L",
    study: [
      "Occupancy is rooms sold divided by rooms available.",
      "ADR is room revenue divided by rooms sold. RevPAR uses rooms available.",
      "A quiet day with a full roster pushes the wage percentage up.",
    ],
  },
  {
    slug: "housekeeping-capability",
    title: "Housekeeping Capability Test",
    description: "Room turnaround, linen par levels, work health and safety, and rostering.",
    minutes: 10,
    targetQuestions: "15–20",
    shortLabel: "Housekeeping",
    study: [
      "A departure is turned and checked before the next arrival.",
      "Par linen covers the rooms in use plus a set in the wash.",
      "A wet floor or loose tile comes out of service until it is safe.",
    ],
  },
  {
    slug: "gds-capability",
    title: "GDS Capability Test",
    description: "OTA channels, GDS corporate bookings, rate parity, and inventory.",
    minutes: 12,
    targetQuestions: "15–20",
    shortLabel: "GDS",
    study: [
      "The same room and dates should not be cheaper on an OTA than on your own site.",
      "A closed room has to stop selling on every channel.",
      "A corporate booking needs the company, the rate, and the guest name.",
    ],
  },
] as const;

export type CapabilitySlug = (typeof CAPABILITY_CATALOG)[number]["slug"];

export function capabilityBySlug(slug: string) {
  return CAPABILITY_CATALOG.find((item) => item.slug === slug) ?? null;
}

export function capabilityShortLabel(slug: string, title: string) {
  return capabilityBySlug(slug)?.shortLabel ?? title;
}

export const GUESTPOINT_LESSONS = [
  {
    id: "walk-in",
    title: "A walk-in at the desk",
    body: "Take the guest's name, set the rate, and leave a reservation the next shift can trust.",
  },
  {
    id: "split-folio",
    title: "A split folio",
    body: "When a company pays the room and the guest pays the extras, the charges land on the right account.",
  },
  {
    id: "close-the-day",
    title: "Closing the day",
    body: "Run the end of day and know which rooms are occupied, vacant, or out of order.",
  },
] as const;
