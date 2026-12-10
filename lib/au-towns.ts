export const AU_TOWNS = [
  { name: "Adelaide", state: "SA" },
  { name: "Airlie Beach", state: "QLD" },
  { name: "Albany", state: "WA" },
  { name: "Albury", state: "NSW" },
  { name: "Alice Springs", state: "NT" },
  { name: "Armidale", state: "NSW" },
  { name: "Atherton", state: "QLD" },
  { name: "Bairnsdale", state: "VIC" },
  { name: "Ballarat", state: "VIC" },
  { name: "Ballina", state: "NSW" },
  { name: "Bathurst", state: "NSW" },
  { name: "Bendigo", state: "VIC" },
  { name: "Brisbane", state: "QLD" },
  { name: "Broken Hill", state: "NSW" },
  { name: "Broome", state: "WA" },
  { name: "Bunbury", state: "WA" },
  { name: "Bundaberg", state: "QLD" },
  { name: "Burnie", state: "TAS" },
  { name: "Byron Bay", state: "NSW" },
  { name: "Cairns", state: "QLD" },
  { name: "Canberra", state: "ACT" },
  { name: "Carnarvon", state: "WA" },
  { name: "Central Coast", state: "NSW" },
  { name: "Charleville", state: "QLD" },
  { name: "Coffs Harbour", state: "NSW" },
  { name: "Darwin", state: "NT" },
  { name: "Devonport", state: "TAS" },
  { name: "Dubbo", state: "NSW" },
  { name: "Echuca", state: "VIC" },
  { name: "Emerald", state: "QLD" },
  { name: "Esperance", state: "WA" },
  { name: "Forster", state: "NSW" },
  { name: "Geelong", state: "VIC" },
  { name: "Geraldton", state: "WA" },
  { name: "Gladstone", state: "QLD" },
  { name: "Gold Coast", state: "QLD" },
  { name: "Goulburn", state: "NSW" },
  { name: "Grafton", state: "NSW" },
  { name: "Griffith", state: "NSW" },
  { name: "Gympie", state: "QLD" },
  { name: "Hervey Bay", state: "QLD" },
  { name: "Hobart", state: "TAS" },
  { name: "Horsham", state: "VIC" },
  { name: "Innisfail", state: "QLD" },
  { name: "Kalgoorlie", state: "WA" },
  { name: "Karratha", state: "WA" },
  { name: "Katherine", state: "NT" },
  { name: "Kempsey", state: "NSW" },
  { name: "Kingaroy", state: "QLD" },
  { name: "Launceston", state: "TAS" },
  { name: "Lismore", state: "NSW" },
  { name: "Longreach", state: "QLD" },
  { name: "Mackay", state: "QLD" },
  { name: "Mandurah", state: "WA" },
  { name: "Maryborough", state: "QLD" },
  { name: "Melbourne", state: "VIC" },
  { name: "Mildura", state: "VIC" },
  { name: "Moree", state: "NSW" },
  { name: "Mount Gambier", state: "SA" },
  { name: "Mount Isa", state: "QLD" },
  { name: "Murray Bridge", state: "SA" },
  { name: "Narrabri", state: "NSW" },
  { name: "Newcastle", state: "NSW" },
  { name: "Noosa", state: "QLD" },
  { name: "Nowra", state: "NSW" },
  { name: "Orange", state: "NSW" },
  { name: "Parkes", state: "NSW" },
  { name: "Perth", state: "WA" },
  { name: "Port Augusta", state: "SA" },
  { name: "Port Douglas", state: "QLD" },
  { name: "Port Hedland", state: "WA" },
  { name: "Port Lincoln", state: "SA" },
  { name: "Port Macquarie", state: "NSW" },
  { name: "Queanbeyan", state: "NSW" },
  { name: "Renmark", state: "SA" },
  { name: "Rockhampton", state: "QLD" },
  { name: "Roma", state: "QLD" },
  { name: "Sale", state: "VIC" },
  { name: "Shepparton", state: "VIC" },
  { name: "Stanthorpe", state: "QLD" },
  { name: "Sunshine Coast", state: "QLD" },
  { name: "Swan Hill", state: "VIC" },
  { name: "Sydney", state: "NSW" },
  { name: "Tamworth", state: "NSW" },
  { name: "Taree", state: "NSW" },
  { name: "Toowoomba", state: "QLD" },
  { name: "Townsville", state: "QLD" },
  { name: "Traralgon", state: "VIC" },
  { name: "Tweed Heads", state: "NSW" },
  { name: "Victor Harbor", state: "SA" },
  { name: "Wagga Wagga", state: "NSW" },
  { name: "Wangaratta", state: "VIC" },
  { name: "Warrnambool", state: "VIC" },
  { name: "Warwick", state: "QLD" },
  { name: "Whyalla", state: "SA" },
  { name: "Wodonga", state: "VIC" },
  { name: "Wollongong", state: "NSW" },
  { name: "Yeppoon", state: "QLD" },
] as const;

export type AuTown = { name: string; state: string; label: string };

export function suggestTowns(query: string, extra: string[] = []) {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [] as AuTown[];

  const known = AU_TOWNS.filter((town) =>
    `${town.name} ${town.state}`.toLowerCase().includes(needle),
  ).map((town) => ({
    name: town.name,
    state: town.state,
    label: `${town.name}, ${town.state}`,
  }));

  const knownNames = new Set(known.map((town) => town.name.toLowerCase()));
  const extras = extra
    .map((place) => place.trim())
    .filter(
      (place) =>
        place.length >= 2 &&
        place.length <= 40 &&
        !/\d/.test(place) &&
        place.toLowerCase().includes(needle),
    )
    .filter((place) => !knownNames.has(place.toLowerCase()))
    .map((place) => ({ name: place, state: "", label: place }));

  return [...known, ...extras].slice(0, 8);
}
