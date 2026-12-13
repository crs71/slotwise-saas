/** CSV for spreadsheets: quoted fields, CRLF rows, and a UTF-8 BOM so Excel reads ă, ș, é correctly. */
export function csvCell(value: string | number | null | undefined) {
  let s = value == null ? '' : String(value);
  // A customer could type a name like "=HYPERLINK(...)": a leading quote stops a
  // spreadsheet from running it as a formula (CSV injection).
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csv(rows: (string | number | null | undefined)[][]) {
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** "2026-12-15 09:30" in the shop's own time zone. */
export function localStamp(iso: string, timeZone: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
