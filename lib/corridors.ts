export type Corridor = {
  slug: string;
  title: string;
  summary: string;
  matches: (location: string) => boolean;
};

function haystack(location: string) {
  return location.toLowerCase();
}

function includesAny(location: string, needles: string[]) {
  const text = haystack(location);
  return needles.some((needle) => text.includes(needle));
}

export const CORRIDORS: Corridor[] = [
  {
    slug: "queensland",
    title: "Queensland",
    summary:
      "Motels from the Gold Coast and Brisbane through the Bruce Highway towns to Cairns.",
    matches: (location) =>
      includesAny(location, [
        "queensland",
        "qld",
        "brisbane",
        "gold coast",
        "sunshine coast",
        "cairns",
        "townsville",
        "mackay",
        "rockhampton",
        "bundaberg",
        "toowoomba",
        "gladstone",
        "hervey",
        "airlie",
        "whitsunday",
        "longreach",
      ]),
  },
  {
    slug: "pacific-highway",
    title: "Pacific Highway",
    summary:
      "The coastal motel strip from the Gold Coast and Northern Rivers through the Mid North Coast to Newcastle.",
    matches: (location) =>
      includesAny(location, [
        "pacific highway",
        "pacific hwy",
        "gold coast",
        "tweed",
        "byron",
        "ballina",
        "lismore",
        "grafton",
        "coffs",
        "woolgoolga",
        "kempsey",
        "port macquarie",
        "taree",
        "bulahdelah",
        "newcastle",
      ]),
  },
  {
    slug: "bruce-highway",
    title: "Bruce Highway",
    summary:
      "Queensland's inland-coast highway motels, from the Sunshine Coast north to Cairns.",
    matches: (location) =>
      includesAny(location, [
        "bruce highway",
        "bruce hwy",
        "caboolture",
        "gympie",
        "maryborough",
        "childers",
        "miriam vale",
        "rockhampton",
        "mackay",
        "bowen",
        "townsville",
        "cairns",
        "innisfail",
        "tully",
      ]),
  },
  {
    slug: "regional-nsw",
    title: "Regional NSW",
    summary:
      "Motels outside the Sydney basin, including the highways, the Riverina, and the New England.",
    matches: (location) => {
      const text = haystack(location);
      const regional = includesAny(text, [
        "nsw",
        "new south wales",
        "wagga",
        "dubbo",
        "orange",
        "bathurst",
        "tamworth",
        "armidale",
        "albury",
        "griffith",
        "nowra",
        "goulburn",
        "broken hill",
        "coffs",
        "port macquarie",
        "lismore",
        "tweed",
        "byron",
        "grafton",
        "newcastle",
        "taree",
        "kempsey",
      ]);
      const sydney = includesAny(text, [
        "sydney",
        "parramatta",
        "bondi",
        "manly",
        "chatswood",
        "hornsby",
        "penrith",
        "liverpool",
      ]);
      return regional && !sydney;
    },
  },
  {
    slug: "victoria",
    title: "Victoria",
    summary:
      "Motels across Victoria, from Melbourne and Geelong out to the regional highways.",
    matches: (location) =>
      /\bvic\b/.test(haystack(location)) ||
      includesAny(location, [
        "victoria",
        "melbourne",
        "geelong",
        "ballarat",
        "bendigo",
        "shepparton",
        "mildura",
        "warrnambool",
        "wangaratta",
        "traralgon",
      ]),
  },
];

export function corridorBySlug(slug: string) {
  return CORRIDORS.find((corridor) => corridor.slug === slug) ?? null;
}
