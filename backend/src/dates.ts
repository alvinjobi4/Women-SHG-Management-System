import { z } from 'zod';
import { HttpError } from './http.js';

const indiaFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });
export const indiaDate = (date = new Date()) => indiaFormatter.format(date);

export function paymentDate(value?: string) {
  if (!value) return new Date();
  if (!z.string().date().safeParse(value).success && !z.string().datetime({ offset: true }).safeParse(value).success) {
    throw new HttpError(400, 'INVALID_DATE', 'Use a valid payment date.');
  }
  return new Date(value);
}
