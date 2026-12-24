import { z } from 'zod';

/**
 * An opening, closing or break time from the settings form: a real HH:MM on the
 * 15-minute grid. book_slot() accepts only times on that grid, so a shop that
 * opened at 09:10 would show free times that nobody can book.
 */
export const quarterHour = z.string().regex(/^([01]\d|2[0-3]):(00|15|30|45)$/);
