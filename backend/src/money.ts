import { HttpError } from './http.js';

// Prisma Int holds signed 32-bit values. Aggregates can be larger.
export const MAX_PAISE = 2_147_483_647;
export const rupees = (paise: number) => paise / 100;

export function toPaise(value: unknown) {
  const input = typeof value === 'number' || typeof value === 'string' ? String(value).trim() : '';
  if (!/^\d+(\.\d{1,2})?$/.test(input) || input.length > 16) {
    throw new HttpError(400, 'INVALID_AMOUNT', 'Use a positive amount with up to two decimal places.');
  }
  const [whole, fraction = ''] = input.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (paise <= 0 || paise > MAX_PAISE) {
    throw new HttpError(400, 'INVALID_AMOUNT', 'Amount is outside the supported range.');
  }
  return paise;
}

export function rateBasisPoints(value: unknown) {
  const text = typeof value === 'number' || typeof value === 'string' ? String(value).trim() : '';
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text) || Number(text) > 100) {
    throw new HttpError(400, 'INVALID_RATE', 'Interest must be between 0 and 100 percent, with up to two decimal places.');
  }
  return Math.round(Number(text) * 100);
}

export function loanInterest(principalPaise: number, basisPoints: number) {
  const interest = Math.floor((principalPaise * basisPoints + 5000) / 10000);
  if (principalPaise + interest > MAX_PAISE) {
    throw new HttpError(400, 'INVALID_AMOUNT', 'Loan total is outside the supported range.');
  }
  return interest;
}

export function availablePaise(savings: number, disbursed: number, repaid: number) {
  return Math.max(0, savings - disbursed + repaid);
}
