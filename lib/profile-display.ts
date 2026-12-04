export function visibleTags(values: string[]) {
  return values
    .map((value) => value.trim())
    .filter((value) => value.length > 0 && value.toLowerCase() !== "other");
}

export function experienceYearsLabel(years: number) {
  const whole = Math.max(0, Math.round(years));
  if (whole <= 0) return "Experience to add";
  return `${whole} ${whole === 1 ? "Year" : "Years"} Experience`;
}

export function largestPropertyLabel(rooms: number) {
  const count = Math.max(0, Math.round(rooms));
  if (count <= 0) return "Rooms to add";
  return `Up to ${count} Rooms`;
}

export function trustProofLabel(input: {
  confirmedReferences: number;
  introReady: boolean;
}) {
  if (input.confirmedReferences > 0) return "Confirmed Reference";
  if (input.introReady) return "Intro Video Ready";
  return "Checks still open";
}

export function profileInitials(name: string) {
  const letters = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return letters || "M";
}
