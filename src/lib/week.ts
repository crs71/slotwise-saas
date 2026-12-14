// Calendar-date arithmetic on YYYY-MM-DD strings (no time zone involved).

const toUtc = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const fromUtc = (date: Date) => date.toISOString().slice(0, 10);

/** The calendar date `n` days after `day` (n may be negative). */
export function addDays(day: string, n: number) {
  const date = toUtc(day);
  date.setUTCDate(date.getUTCDate() + n);
  return fromUtc(date);
}

/** The Monday of the week that contains `day`. */
export function mondayOf(day: string) {
  const weekday = (toUtc(day).getUTCDay() + 6) % 7; // 0 = Monday
  return addDays(day, -weekday);
}

/** A valid YYYY-MM-DD from a query string, or null. */
export function parseDay(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return fromUtc(toUtc(value)) === value ? value : null;
}
