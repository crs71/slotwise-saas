/**
 * The exact moment of a wall-clock time in a time zone:
 * zonedTimeToUtc('2026-12-15', '09:30', 'Europe/Bucharest') -> 2026-12-15T07:30:00.000Z.
 * Works across daylight saving changes (the offset is read for that very moment).
 */
export function zonedTimeToUtc(day: string, time: string, timeZone: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wall - offsetMs(new Date(wall), timeZone);
  // Second pass: the offset at the guessed moment can differ near a DST change.
  guess = wall - offsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

/** How far ahead of UTC the zone's clock is at that moment, in milliseconds. */
function offsetMs(at: Date, timeZone: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(at).map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}
