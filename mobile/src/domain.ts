export type Kind = 'SAVINGS' | 'LOAN' | 'REPAYMENT';
export type Status = 'PENDING' | 'APPROVED' | 'POSTED' | 'DISBURSED' | 'REJECTED';
export type Draft = {
  id: string;
  kind: Kind;
  state: 'draft' | 'queued' | 'blocked';
  amount: string;
  period: string;
  paymentDate: string;
  paymentReference: string;
  purpose: string;
  duration: string;
  loanId: string;
  receiptId?: string;
  issue?: string;
};
type Base = { clientId: string; amountPaise: number };
type Payment = { paymentDate: string; paymentReference: string; receipt: string };
export type Submission = Base & (
  { kind: 'LOAN'; purpose: string; durationMonths: number } |
  (Payment & ({ kind: 'SAVINGS'; month: number; year: number } | { kind: 'REPAYMENT'; loanId: string }))
);

export class InputError extends Error {
  constructor(public code: string) { super(code); }
}

export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());

export function amountPaise(text: string) {
  const normalized = text.trim().replace(/[೦-೯]/g, (digit) => String(digit.charCodeAt(0) - 0x0CE6)).replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(normalized)) throw new InputError('INVALID_AMOUNT');
  const [whole, fraction = ''] = normalized.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (amount <= 0 || amount > 2_147_483_647) throw new InputError('INVALID_AMOUNT');
  return amount;
}

export function newDraft(id: string, kind: Kind, suggestedPaise?: number): Draft {
  const date = today();
  return {
    id, kind, state: 'draft', amount: suggestedPaise ? (suggestedPaise / 100).toFixed(2) : '',
    period: date.slice(0, 7), paymentDate: date, paymentReference: '', purpose: '', duration: '', loanId: '',
  };
}

export function payload(draft: Draft, receipt: string): Submission {
  const base = { clientId: draft.id, amountPaise: amountPaise(draft.amount) };
  if (draft.kind === 'LOAN') {
    const purpose = draft.purpose.trim();
    const durationMonths = Number(draft.duration);
    if (purpose.length < 3 || purpose.length > 500 || !/^\d{1,3}$/.test(draft.duration) || durationMonths < 1 || durationMonths > 120) {
      throw new InputError('INVALID_TERMS');
    }
    return { ...base, kind: 'LOAN', purpose, durationMonths };
  }

  const date = draft.paymentDate.trim();
  const parsedDate = new Date(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.valueOf()) ||
      parsedDate.toISOString().slice(0, 10) !== date || date > today()) {
    throw new InputError('INVALID_DATE');
  }
  const paymentReference = draft.paymentReference.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9 /_-]{2,59}$/.test(paymentReference) || paymentReference.replace(/[ /_-]/g, '').length < 3) {
    throw new InputError('INVALID_REFERENCE');
  }
  if (!receipt) throw new InputError('INVALID_RECEIPT');
  const payment = { ...base, paymentDate: date, paymentReference, receipt };
  if (draft.kind === 'REPAYMENT') {
    if (!draft.loanId) throw new InputError('LOAN_REQUIRED');
    return { ...payment, kind: 'REPAYMENT', loanId: draft.loanId };
  }
  const period = draft.period.trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || Number(period.slice(0, 4)) < 1900 || period > today().slice(0, 7)) {
    throw new InputError('INVALID_PERIOD');
  }
  return { ...payment, kind: 'SAVINGS', year: Number(period.slice(0, 4)), month: Number(period.slice(5)) };
}

export function syncDisposition(status: number) {
  if (status === 401) return 'session';
  if (!status || status >= 500 || [408, 425, 429].includes(status)) return 'retry';
  return 'blocked';
}
