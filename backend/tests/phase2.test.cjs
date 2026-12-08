const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { test } = require('node:test');
const { promisify } = require('node:util');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');

const migration = (name) => readFileSync(path.join(__dirname, '../prisma/migrations', name, 'migration.sql'), 'utf8');
const phase1 = migration('20260911000000_phase1_baseline');
const phase2 = migration('20261207000000_member_workflows');
const date = Date.parse('2025-12-01T00:00:00.000Z');

function phase1Fixture(file, passwordHash) {
  const db = new DatabaseSync(file);
  db.exec(phase1);
  db.exec(`
    INSERT INTO "Group" (id,groupCode,name,formationDate,monthlyContribution,bankReference,updatedAt)
      VALUES ('g','TEST-1','Fictional Group',${date},50.01,'XXXX',${date});
    INSERT INTO Member (id,memberCode,groupId,name,phone,address,joinDate,monthlyContribution,updatedAt)
      VALUES ('m1','TEST-M1','g','Asha Example','0000000000','Example address',${date},50.01,${date}),
             ('m2','TEST-M2','g','Devi Example','0000000000','Example address',${date},50.01,${date});
    INSERT INTO Savings (id,memberId,groupId,month,year,amount,paymentDate)
      VALUES ('s','m1','g',12,2025,1000.05,${date});
    INSERT INTO Loan (id,loanCode,memberId,groupId,principalAmount,interestRate,interestAmount,totalPayable,
      amountRepaid,outstandingAmount,loanDate,purpose,repaymentDuration,status,updatedAt)
      VALUES ('l','TEST-LOAN','m2','g',120.05,1,1.20,121.25,21.25,100,${date},'Fictional supplies',6,'Partially Paid',${date});
    INSERT INTO Repayment (id,repaymentCode,loanId,memberId,groupId,amount,paymentDate)
      VALUES ('r','TEST-REPAY','l','m2','g',21.25,${date});
    INSERT INTO "Transaction" (id,transactionCode,memberId,groupId,type,amount,referenceId,date)
      VALUES ('t1','TEST-TXN-1','m1','g','Savings',1000.05,'s',${date}),
             ('t2','TEST-TXN-2','m2','g','Loan Disbursement',120.05,'l',${date}),
             ('t3','TEST-TXN-3','m2','g','Loan Repayment',21.25,'r',${date});
    INSERT INTO Setting (id,updatedAt) VALUES ('global-settings',${date});
  `);
  db.prepare('INSERT INTO User (id,name,email,passwordHash) VALUES (?,?,?,?)')
    .run('a', 'Fictional Administrator', 'admin@example.test', passwordHash);
  return db;
}

test('legacy migration retains IDs, relationships, logins and monetary values', () => {
  const db = phase1Fixture(':memory:', 'fictional-hash');
  try {
    db.exec(phase2);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    assert.equal(db.prepare(`SELECT amount FROM Savings WHERE id='s'`).get().amount, 100005);
    assert.equal(db.prepare(`SELECT monthlyContribution FROM "Group" WHERE id='g'`).get().monthlyContribution, 5001);
    assert.equal(db.prepare(`SELECT monthlyContribution FROM Member WHERE id='m1'`).get().monthlyContribution, 5001);
    const loan = db.prepare(`SELECT principalAmount, interestAmount, totalPayable, amountRepaid, outstandingAmount FROM Loan WHERE id='l'`).get();
    assert.deepEqual(Object.values(loan), [12005, 120, 12125, 2125, 10000]);
    assert.equal(db.prepare(`SELECT amount FROM Repayment WHERE id='r'`).get().amount, 2125);
    assert.deepEqual(db.prepare(`SELECT amount, typeof(amount) AS storage FROM "Transaction" ORDER BY id`).all().map(Object.values),
      [[100005, 'integer'], [12005, 'integer'], [2125, 'integer']]);
    assert.equal(db.prepare('SELECT maxLoanAmount FROM Setting').get().maxLoanAmount, 5_000_000);
    assert.deepEqual(Object.values(db.prepare(`SELECT id, passwordHash, role, enabled FROM User`).get()), ['a', 'fictional-hash', 'ADMIN', 1]);
  } finally { db.close(); }
});

test('migration rolls back instead of truncating an out-of-range legacy amount', () => {
  const db = phase1Fixture(':memory:', 'fictional-hash');
  try {
    db.exec(`UPDATE Savings SET amount = 30000000 WHERE id='s'`);
    assert.throws(() => db.exec(phase2), /CHECK constraint failed/);
    db.exec('ROLLBACK');
    assert.equal(db.prepare(`SELECT amount FROM Savings WHERE id='s'`).get().amount, 30000000);
    assert.equal(db.prepare(`SELECT name FROM sqlite_master WHERE name='FinancialRequest'`).get(), undefined);
  } finally { db.close(); }
});

// A fictional one-pixel PNG plus a unique ancillary marker for each synthetic payment.
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yWioAAAAASUVORK5CYII=', 'base64');
function receipt(marker) {
  return Buffer.concat([pixel, createHash('sha256').update(marker).digest()]).toString('base64');
}

test('member and admin financial workflows against a migrated database', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'shg-phase2-'));
  const file = path.join(dir, 'workflows.db');
  const db = phase1Fixture(file, await bcrypt.hash('Fictional-admin-password', 4));
  db.exec(phase2);
  db.close();
  process.env.DATABASE_URL = 'file:' + file.replace(/\\/g, '/');
  process.env.JWT_SECRET = 'test-only-private-key-0000000000000000';
  const { prisma } = require('../dist/prisma.js');
  const { app } = require('../dist/app.js');
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await promisify(server.close.bind(server))();
    await prisma.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function call(url, { token, body, method = body === undefined ? 'GET' : 'POST' } = {}) {
    const response = await fetch(base + url, {
      method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  }
  async function expectStatus(url, options, status) {
    const result = await call(url, options);
    assert.equal(result.status, status, `${url} returned ${JSON.stringify(result.body)}`);
    return result.body;
  }
  const login = (email, password, role, status = 200) => expectStatus('/auth/login', { body: { email, password, role } }, status);
  const admin = (await login('admin@example.test', 'Fictional-admin-password', 'ADMIN')).token;
  const memberPassword = 'Fictional-member-password';
  const account = (id, body) => expectStatus('/admin/member-accounts/' + id, { token: admin, method: 'PUT', body }, 200);
  await account('m1', { action: 'CREATE', email: 'asha@example.test', password: memberPassword });
  await account('m2', { action: 'CREATE', email: 'devi@example.test', password: memberPassword });
  const member = (await login('asha@example.test', memberPassword, 'MEMBER')).token;
  const other = (await login('devi@example.test', memberPassword, 'MEMBER')).token;
  const dashboard = (token = member) => expectStatus('/member/dashboard', { token }, 200);
  const fund = async () => (await expectStatus('/loans/check-fund?groupId=g', { token: admin }, 200)).availableFund;
  const submit = (body, status = 201, token = member) => expectStatus('/member/requests', { token, body }, status);
  const decide = (id, action, status = 200, extra = {}) => expectStatus(`/admin/requests/${id}/decision`, {
    token: admin, body: { action, ...extra },
  }, status);
  const group = async () => (await expectStatus('/groups/g', { token: admin }, 200)).group;
  const today = '2025-12-03';

  await t.test('session guards, role isolation, ownership and legacy response units', async () => {
    await expectStatus('/dashboard', {}, 401);
    await expectStatus('/groups', { token: member }, 403);
    await expectStatus('/admin/audit', { token: member }, 403);
    await expectStatus('/member/dashboard', { token: admin }, 403);
    await login('asha@example.test', memberPassword, 'ADMIN', 401);
    assert.equal((await dashboard()).savingsPaise, 100005);
    assert.equal((await dashboard()).outstandingPaise, 0);
    assert.equal((await dashboard(other)).outstandingPaise, 10000);
    assert.equal((await group()).summary.totalSavings, 1000.05);
    assert.equal(await fund(), 901.25);
    assert.equal((await expectStatus('/member/transactions', { token: member }, 200)).items.length, 1);
    await submit({
      clientId: randomUUID(), kind: 'REPAYMENT', loanId: 'l', amountPaise: 100,
      paymentDate: today, paymentReference: 'OTHER-01', receipt: receipt('other'),
    }, 404);
  });

  let loanId;
  await t.test('receipt verification, duplicate prevention, and atomic contribution posting', async () => {
    const input = {
      clientId: randomUUID(), kind: 'SAVINGS', month: 11, year: 2025, amountPaise: 8751,
      paymentDate: today, paymentReference: 'REC-01', receipt: receipt('savings'),
    };
    const bad = await submit({ ...input, receipt: Buffer.from('fake receipt').toString('base64') }, 400);
    assert.equal(bad.code, 'INVALID_RECEIPT');
    const results = await Promise.all([call('/member/requests', { token: member, body: input }), call('/member/requests', { token: member, body: input })]);
    assert.equal(results.filter(({ status }) => status === 201).length, 1);
    assert.ok(results.every(({ status }) => [200, 201, 503].includes(status)), JSON.stringify(results));
    const { request } = results.find(({ status }) => status === 201).body;
    assert.equal((await submit(input, 200)).request.id, request.id);
    assert.equal((await submit({ ...input, amountPaise: 90 }, 409)).code, 'REQUEST_KEY_CONFLICT');
    assert.equal((await submit({ ...input, clientId: randomUUID() }, 409)).code, 'DUPLICATE_SAVINGS');
    assert.equal((await submit({ ...input, month: 10, clientId: randomUUID(), receipt: receipt('different image') }, 409)).code, 'DUPLICATE_PAYMENT');
    assert.equal((await submit({ ...input, month: 10, clientId: randomUUID(), paymentReference: 'DIFFERENT' }, 409)).code, 'DUPLICATE_PAYMENT');
    assert.equal((await dashboard()).savingsPaise, 100005);
    assert.equal((await expectStatus('/member/requests', { token: other }, 200)).items.length, 0);
    await expectStatus(`/admin/requests/${request.id}/receipt`, { token: other }, 403);
    const attachment = await expectStatus(`/admin/requests/${request.id}/receipt`, { token: admin }, 200);
    assert.equal(attachment.base64, input.receipt);
    assert.equal(attachment.mime, 'image/png');
    assert.equal((await decide(request.id, 'APPROVE', 409)).code, 'RECEIPT_REQUIRED');
    await decide(request.id, 'VERIFY_RECEIPT');
    await decide(request.id, 'VERIFY_RECEIPT', 409);
    assert.equal((await dashboard()).savingsPaise, 100005);
    const approvals = await Promise.all(Array.from({ length: 2 }, () =>
      call(`/admin/requests/${request.id}/decision`, { token: admin, body: { action: 'APPROVE' } })));
    assert.equal(approvals.filter(({ status }) => status === 200).length, 1);
    assert.ok(approvals.every(({ status }) => [200, 409, 503].includes(status)));
    await decide(request.id, 'APPROVE', 409);
    assert.equal((await dashboard()).savingsPaise, 108756);
    assert.equal(await fund(), 988.76);
    assert.equal((await group()).summary.totalSavings, 1087.56);
    assert.equal(await prisma.savings.count({ where: { memberId: 'm1', month: 11, year: 2025 } }), 1);
  });

  await t.test('loan approval only sets terms, and disbursement updates funds once', async () => {
    const body = { clientId: randomUUID(), kind: 'LOAN', amountPaise: 10050, purpose: 'Fictional supplies', durationMonths: 6 };
    const { request } = await submit(body);
    await decide(request.id, 'DISBURSE', 409);
    const approval = (await decide(request.id, 'APPROVE')).request;
    assert.equal(approval.status, 'APPROVED');
    assert.equal(approval.interestRate, 1);
    assert.equal(approval.interestPaise, 101);
    await expectStatus('/settings', { token: admin, method: 'PUT', body: { defaultInterestRate: 2.5 } }, 200);
    assert.equal((await dashboard()).outstandingPaise, 0);
    assert.equal(await fund(), 988.76);
    const delegated = (await decide(request.id, 'DISBURSE')).request;
    loanId = delegated.postedRecordId;
    await decide(request.id, 'DISBURSE', 409);
    assert.equal((await dashboard()).outstandingPaise, 10151);
    assert.equal(await fund(), 888.26);
    const large = (await submit({ ...body, clientId: randomUUID(), amountPaise: 150000 })).request;
    assert.equal((await decide(large.id, 'APPROVE')).request.interestRate, 2.5);
    assert.equal((await decide(large.id, 'DISBURSE', 409)).code, 'INSUFFICIENT_FUNDS');
    assert.equal((await decide(large.id, 'REJECT', 200, { reason: 'Fictional test reason' })).request.status, 'REJECTED');
    assert.equal(await fund(), 888.26);
  });

  await t.test('repayment is revalidated at review and only official postings reduce the balance', async () => {
    const input = { clientId: randomUUID(), kind: 'REPAYMENT', amountPaise: 5100, loanId, paymentDate: today,
      paymentReference: 'PAY-50', receipt: receipt('repayment 1') };
    const earlier = (await submit(input)).request;
    const competing = (await submit({ ...input, clientId: randomUUID(), paymentReference: 'PAY-51', receipt: receipt('repayment 2') })).request;
    await submit({ ...input, clientId: randomUUID(), amountPaise: 11000 }, 409);
    assert.equal((await dashboard()).outstandingPaise, 10151);
    await decide(earlier.id, 'VERIFY_RECEIPT');
    await decide(competing.id, 'VERIFY_RECEIPT');
    await decide(earlier.id, 'APPROVE');
    assert.equal((await dashboard()).outstandingPaise, 5051);
    assert.equal((await decide(competing.id, 'APPROVE', 409)).code, 'EXCESS_REPAYMENT');
    await decide(competing.id, 'REJECT', 200, { reason: 'Exceeds the updated balance' });
    const corrected = (await submit({ ...input, clientId: randomUUID(), amountPaise: 5051,
      paymentReference: 'PAY-51', receipt: receipt('repayment 2') })).request;
    await decide(corrected.id, 'VERIFY_RECEIPT');
    await decide(corrected.id, 'APPROVE');
    assert.equal((await dashboard()).outstandingPaise, 0);
    assert.equal((await prisma.loan.findUnique({ where: { id: loanId } })).status, 'Fully Paid');
    assert.equal(await fund(), 989.77);
    assert.equal((await expectStatus('/member/transactions', { token: member }, 200)).items.length, 5);
    assert.equal((await expectStatus('/member/transactions', { token: other }, 200)).items.length, 2);
    assert.equal((await expectStatus('/reports/repayments', { token: admin }, 200)).summary.totalRepaymentsAmount, 122.76);
  });

  await t.test('notification read scope, audit log and account revocation', async () => {
    const notices = await expectStatus('/notifications', { token: member }, 200);
    assert.ok(notices.unread > 0);
    assert.ok(notices.items.some(({ event }) => event === 'REJECT'));
    await expectStatus('/notifications/' + notices.items[0].id + '/read', { token: other, body: {} }, 404);
    await expectStatus('/notifications/' + notices.items[0].id + '/read', { token: member, body: {} }, 204);
    assert.equal((await expectStatus('/notifications', { token: member }, 200)).unread, notices.unread - 1);
    assert.ok((await expectStatus('/notifications', { token: admin }, 200)).items.some(({ event }) => event === 'SUBMITTED'));
    const audit = await expectStatus('/admin/audit', { token: admin }, 200);
    assert.equal(audit.items.filter(({ action }) => action === 'DISBURSE').length, 1);
    assert.ok(audit.items.some(({ action, detail }) => action === 'REJECT' && detail === 'Exceeds the updated balance'));
    await account('m1', { action: 'UPDATE', enabled: false });
    await expectStatus('/member/dashboard', { token: member }, 401);
    await login('asha@example.test', memberPassword, 'MEMBER', 401);
    await account('m1', { action: 'UPDATE', enabled: true, password: 'Changed-member-password' });
    await expectStatus('/member/dashboard', { token: member }, 401);
    const newLogin = await login('asha@example.test', 'Changed-member-password', 'MEMBER');
    assert.equal((await dashboard(newLogin.token)).outstandingPaise, 0);
  });
});
