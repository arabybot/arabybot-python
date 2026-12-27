const DAY = 86_400_000;

/** Whole days until a date like "2027-03-14", both in UTC as registries count. */
export function daysLeft(expiresOn: string | null, now: number): number | null {
  return expiresOn === null ? null : Math.round(Date.parse(expiresOn) / DAY) - Math.floor(now / DAY);
}

/** Reads "30, 7, 1". A text without a number in it is an error in the app, said the first time it is read. */
export function warnDays(text = "30,7,1"): number[] {
  const days = text.split(",").map((day) => Number(day.trim() || NaN));
  if (!days.every((day) => Number.isInteger(day) && day >= 0)) throw new Error(`WARN_DAYS is a list of days like "30,7,1", not "${text}"`);
  return days.sort((a, b) => a - b);
}

/**
 * The warning a domain deserves now, or null. Two answers that deserve the same one give the same text,
 * which is how each is given once: for each number of days before each date, and for each kind of trouble.
 */
export function warningFor(
  { status, expiresOn, checkedAt }: { status: string; expiresOn: string | null; checkedAt: number | null },
  left: number | null,
  days: number[],
): string | null {
  if (checkedAt === null || status === "no_date") return null;
  if (status !== "ok") return `${status} ${expiresOn}`;
  if (left === null) return null;
  const step = days.find((day) => left <= day);
  return step === undefined ? null : `${step} ${expiresOn}`;
}
