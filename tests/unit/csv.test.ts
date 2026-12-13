import { describe, expect, it } from 'vitest';
import { csv, csvCell, localStamp } from '@/lib/csv';

describe('csv', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('Ana, Maria')).toBe('"Ana, Maria"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
    expect(csvCell(12)).toBe('12');
    expect(csvCell(null)).toBe('');
  });

  it('neutralises spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+40 700')).toBe("'+40 700");
    expect(csvCell('@sum')).toBe("'@sum");
  });

  it('starts with a BOM and uses CRLF rows', () => {
    expect(csv([['a', 'b'], ['ș', 1]])).toBe('﻿a,b\r\nș,1\r\n');
  });

  it('formats times in the shop time zone', () => {
    expect(localStamp('2026-12-15T07:30:00Z', 'Europe/Bucharest')).toBe('2026-12-15 09:30');
    expect(localStamp('2026-07-15T07:30:00Z', 'Europe/Bucharest')).toBe('2026-07-15 10:30');
  });
});
