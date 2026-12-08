const assert = require('node:assert/strict');
const { test } = require('node:test');
const { amountPaise, newDraft, payload, syncDisposition } = require('../src/domain.ts');

test('money parsing preserves paise and accepts Kannada numerals', () => {
  assert.equal(amountPaise('12.03'), 1203);
  assert.equal(amountPaise('೧೨,೦೩'), 1203);
  assert.equal(amountPaise('21474836.47'), 2147483647);
  for (const invalid of ['0', '-1', '12.001', 'Infinity', '21474836.48', '1e3']) {
    assert.throws(() => amountPaise(invalid), { code: 'INVALID_AMOUNT' });
  }
});

test('a persisted offline draft generates the same payload and key when replayed', () => {
  const draft = {
    ...newDraft('persisted-client-id', 'SAVINGS', 1245), state: 'queued',
    paymentReference: ' receipt-01 ', paymentDate: '2025-01-01', period: '2025-01',
  };
  const resumed = JSON.parse(JSON.stringify(draft));
  assert.deepEqual(payload(draft, 'receipt-image'), payload(resumed, 'receipt-image'));
  assert.deepEqual(payload(resumed, 'receipt-image'), {
    kind: 'SAVINGS', clientId: 'persisted-client-id', amountPaise: 1245,
    receipt: 'receipt-image', paymentDate: '2025-01-01', paymentReference: 'receipt-01', month: 1, year: 2025,
  });
  assert.throws(() => payload({ ...draft, paymentDate: '2025-02-30' }, 'receipt-image'), { code: 'INVALID_DATE' });
  assert.throws(() => payload(draft, ''), { code: 'INVALID_RECEIPT' });
});

test('only definitive client errors block a queued submission', () => {
  for (const status of [0, 408, 425, 429, 500, 503]) assert.equal(syncDisposition(status), 'retry');
  assert.equal(syncDisposition(401), 'session');
  assert.equal(syncDisposition(400), 'blocked');
  assert.equal(syncDisposition(409), 'blocked');
});
