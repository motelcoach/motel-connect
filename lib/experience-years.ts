/** Turn a free-text duration such as "18 months" or "2 years" into years. */
export function yearsFromDuration(duration: string) {
  const match = duration.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 0;

  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  if (/month/i.test(duration)) return amount / 12;
  if (/week/i.test(duration)) return amount / 52;
  return amount;
}

export function totalExperienceYears(durations: string[]) {
  const total = durations.reduce(
    (sum, duration) => sum + yearsFromDuration(duration),
    0,
  );
  return Math.max(0, Math.round(total));
}

export function formatExperienceDuration(years: number, months: number) {
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? "month" : "months"}`);
  return parts.join(" ") || "0 months";
}

/** Whole years from structured year/month parts, falling back to duration text. */
export function totalCalendarYears(
  entries: Array<{
    duration: string;
    duration_years?: number;
    duration_months?: number;
  }>,
) {
  const exact = entries.reduce((sum, entry) => {
    if (entry.duration_years != null || entry.duration_months != null) {
      return (
        sum +
        Number(entry.duration_years ?? 0) +
        Number(entry.duration_months ?? 0) / 12
      );
    }
    return sum + yearsFromDuration(entry.duration);
  }, 0);

  return Math.max(0, Math.round(exact));
}
