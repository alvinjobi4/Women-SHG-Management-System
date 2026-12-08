import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { json, Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { endpoint, HttpError } from '../http.js';
import { indiaDate } from '../dates.js';
import { accountStatus, audit, ledgerTransaction, loanTerms, memberInGroup, postLoan, postRepayment, postSavings, repayableLoan } from '../ledger.js';
import { requireRole } from '../middleware/auth.js';
import { MAX_PAISE } from '../money.js';
import { prisma } from '../prisma.js';

const kinds = z.enum(['SAVINGS', 'LOAN', 'REPAYMENT']);
const statuses = z.enum(['PENDING', 'APPROVED', 'POSTED', 'DISBURSED', 'REJECTED']);
const id = z.string().min(1).max(100);
const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(100_000).default(1) });
const pagination = (page: number) => ({ skip: (page - 1) * 25, take: 26 });
const paginated = <T>(rows: T[]) => ({ items: rows.slice(0, 25), hasMore: rows.length > 25 });
const newest = [{ createdAt: 'desc' }, { id: 'desc' }] as const;
const orderBy = [...newest];
const maxReceiptBytes = 2 * 1024 * 1024;
const payment = {
  paymentDate: z.string().date(),
  paymentReference: z.string().trim().min(3).max(60).regex(/^[A-Za-z0-9][A-Za-z0-9 /_-]+$/),
  receipt: z.string().min(8).max(Math.ceil(maxReceiptBytes / 3) * 4),
};
const base = { clientId: z.string().uuid(), amountPaise: z.number().int().min(1).max(MAX_PAISE) };
const submission = z.discriminatedUnion('kind', [
  z.object({ ...base, ...payment, kind: z.literal('SAVINGS'), month: z.number().int().min(1).max(12), year: z.number().int().min(1900).max(9999) }).strict(),
  z.object({ ...base, kind: z.literal('LOAN'), purpose: z.string().trim().min(3).max(500), durationMonths: z.number().int().min(1).max(120) }).strict(),
  z.object({ ...base, ...payment, kind: z.literal('REPAYMENT'), loanId: id }).strict(),
]);

const requestFields = {
  id: true, clientId: true, kind: true, status: true, amountPaise: true, month: true, year: true, paymentDate: true,
  purpose: true, durationMonths: true, loanId: true, interestRate: true, interestPaise: true,
  receiptMime: true, paymentReference: true, receiptVerifiedAt: true, rejectionReason: true, postedRecordId: true,
  createdAt: true, updatedAt: true,
} satisfies Prisma.FinancialRequestSelect;

const adminFields = {
  ...requestFields,
  member: { select: { name: true, memberCode: true } },
  group: { select: { name: true, groupCode: true } },
  loan: { select: { loanCode: true, outstandingAmount: true } },
} satisfies Prisma.FinancialRequestSelect;

const accountFields = { id: true, email: true, enabled: true, memberId: true } satisfies Prisma.UserSelect;
const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
function decodeReceipt(value: string) {
  const bytes = Buffer.from(value, 'base64');
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) &&
    bytes.subarray(-2).equals(Buffer.from([255, 217]));
  if (bytes.length > maxReceiptBytes || bytes.toString('base64') !== value || (!png && !jpeg)) {
    throw new HttpError(400, 'INVALID_RECEIPT', 'Attach a JPEG or PNG receipt up to 2 MB.');
  }
  return { bytes, mime: png ? 'image/png' : 'image/jpeg', digest: hash(bytes) };
}

export const memberRoutes = Router();
memberRoutes.use(requireRole('MEMBER'));

memberRoutes.get('/dashboard', endpoint(async (req, res) => {
  const memberId = req.user!.memberId!;
  const [member, savings, loans, unread] = await prisma.$transaction([
    prisma.member.findUniqueOrThrow({
      where: { id: memberId },
      select: { name: true, memberCode: true, monthlyContribution: true, group: { select: { name: true } } },
    }),
    prisma.savings.aggregate({ where: { memberId }, _sum: { amount: true } }),
    prisma.loan.findMany({
      where: { memberId, outstandingAmount: { gt: 0 } }, orderBy: { loanDate: 'desc' },
      select: { id: true, loanCode: true, purpose: true, outstandingAmount: true },
    }),
    prisma.notification.count({ where: { userId: req.user!.id, readAt: null } }),
  ]);
  res.json({
    name: member.name, memberCode: member.memberCode, groupName: member.group.name,
    monthlyContributionPaise: member.monthlyContribution, savingsPaise: savings._sum.amount ?? 0,
    outstandingPaise: loans.reduce((total, loan) => total + loan.outstandingAmount, 0),
    loans: loans.map(({ outstandingAmount, ...loan }) => ({ ...loan, outstandingPaise: outstandingAmount })), unread,
  });
}));

memberRoutes.get('/transactions', endpoint(async (req, res) => {
  const { page } = pageQuery.parse(req.query);
  const rows = await prisma.transaction.findMany({
    ...pagination(page), where: { memberId: req.user!.memberId! }, orderBy: [{ date: 'desc' }, { id: 'desc' }],
    select: { id: true, transactionCode: true, type: true, amount: true, date: true },
  });
  res.json(paginated(rows.map(({ amount, ...item }) => ({ ...item, amountPaise: amount }))));
}));

memberRoutes.get('/requests', endpoint(async (req, res) => {
  const { page } = pageQuery.parse(req.query);
  res.json(paginated(await prisma.financialRequest.findMany({
    ...pagination(page), where: { memberId: req.user!.memberId! }, orderBy, select: requestFields,
  })));
}));

memberRoutes.post('/requests', json({ limit: '3mb' }), endpoint(async (req, res) => {
  const input = submission.parse(req.body);
  const memberId = req.user!.memberId!;
  const receipt = 'receipt' in input ? decodeReceipt(input.receipt) : null;
  const payloadHash = hash(JSON.stringify({ ...input, ...('receipt' in input ? { receipt: receipt!.digest } : {}) }));
  const result = await ledgerTransaction(async (tx) => {
    const existing = await tx.financialRequest.findUnique({
      where: { memberId_clientId: { memberId, clientId: input.clientId } },
      select: { ...requestFields, payloadHash: true },
    });
    if (existing) {
      const { payloadHash: original, ...request } = existing;
      if (original !== payloadHash) throw new HttpError(409, 'REQUEST_KEY_CONFLICT', 'This submission identifier already has different data.');
      return { request, replay: true };
    }

    const member = await memberInGroup(tx, memberId);
    const account = await tx.user.findUnique({ where: { id: req.user!.id }, select: { enabled: true } });
    if (!account?.enabled || !accountStatus(member)) {
      throw new HttpError(401, 'SESSION_EXPIRED', 'Member access is no longer active.');
    }
    let groupId = member.groupId;
    const extra: Pick<Prisma.FinancialRequestUncheckedCreateInput, 'month' | 'year' | 'loanId' | 'purpose' | 'durationMonths' | 'savingsPeriodKey'> = {};
    if (input.kind === 'SAVINGS') {
      const { month, year } = input;
      const savingsPeriodKey = `${memberId}:${year}:${month}`;
      if (`${year}-${String(month).padStart(2, '0')}` > indiaDate().slice(0, 7)) {
        throw new HttpError(400, 'FUTURE_DATE', 'Savings month cannot be in the future.');
      }
      if (await tx.savings.findUnique({ where: { memberId_month_year: { memberId, month, year } } }) ||
          await tx.financialRequest.findUnique({ where: { savingsPeriodKey }, select: { id: true } })) {
        throw new HttpError(409, 'DUPLICATE_SAVINGS', 'A contribution already exists or is under review for this month.');
      }
      Object.assign(extra, { month, year, savingsPeriodKey });
    } else if (input.kind === 'REPAYMENT') {
      const loan = await repayableLoan(tx, input.loanId, input.amountPaise, memberId);
      groupId = loan.groupId;
      extra.loanId = loan.id;
    } else {
      await loanTerms(tx, input.amountPaise);
      Object.assign(extra, { purpose: input.purpose, durationMonths: input.durationMonths });
    }
    if ('paymentDate' in input && input.paymentDate > indiaDate()) {
      throw new HttpError(400, 'FUTURE_DATE', 'Payment date cannot be in the future.');
    }
    const paymentReference = 'paymentReference' in input ? input.paymentReference.toUpperCase().replace(/[ /_-]/g, '') : null;
    if (paymentReference !== null && paymentReference.length < 3) {
      throw new HttpError(400, 'INVALID_INPUT', 'Payment reference needs at least three letters or numbers.');
    }
    const paymentReferenceKey = paymentReference ? `${groupId}:${paymentReference}` : null;
    if (receipt && await tx.financialRequest.findFirst({
      where: { OR: [{ receiptKey: receipt.digest }, { paymentReferenceKey }] }, select: { id: true },
    })) {
      throw new HttpError(409, 'DUPLICATE_PAYMENT', 'The receipt or payment reference was already submitted.');
    }
    const request = await tx.financialRequest.create({
      data: {
        memberId, groupId, clientId: input.clientId, payloadHash, kind: input.kind, amountPaise: input.amountPaise,
        ...extra, paymentDate: 'paymentDate' in input ? new Date(input.paymentDate) : null,
        paymentReference: 'paymentReference' in input ? input.paymentReference : null, paymentReferenceKey,
        receipt: receipt?.bytes, receiptMime: receipt?.mime, receiptKey: receipt?.digest,
      },
      select: requestFields,
    });
    const admins = await tx.user.findMany({ where: { role: 'ADMIN', enabled: true }, select: { id: true } });
    if (admins.length) {
      await tx.notification.createMany({
        data: admins.map(({ id: userId }) => ({ userId, requestId: request.id, kind: request.kind, event: 'SUBMITTED' })),
      });
    }
    return { request, replay: false };
  });
  res.status(result.replay ? 200 : 201).json(result);
}));

export const notificationRoutes = Router();
notificationRoutes.get('/', endpoint(async (req, res) => {
  const { page } = pageQuery.parse(req.query);
  const where = { userId: req.user!.id };
  const [items, unread] = await prisma.$transaction([
    prisma.notification.findMany({ ...pagination(page), where, orderBy }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
  ]);
  res.json({ ...paginated(items), unread });
}));

notificationRoutes.post('/:id/read', endpoint(async (req, res) => {
  const where = { id: id.parse(req.params.id), userId: req.user!.id };
  const updated = await prisma.notification.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } });
  if (!updated.count && !await prisma.notification.findFirst({ where })) {
    throw new HttpError(404, 'NOT_FOUND', 'Notification was not found.');
  }
  res.status(204).end();
}));

export const adminWorkflowRoutes = Router();

adminWorkflowRoutes.get('/requests', endpoint(async (req, res) => {
  const { page, status, kind, requestId } = pageQuery.extend({
    status: statuses.optional(), kind: kinds.optional(), requestId: id.optional(),
  }).parse(req.query);
  res.json(paginated(await prisma.financialRequest.findMany({
    ...pagination(page), where: { id: requestId, status, kind }, orderBy, select: adminFields,
  })));
}));

adminWorkflowRoutes.get('/requests/:id/receipt', endpoint(async (req, res) => {
  const request = await prisma.financialRequest.findUnique({
    where: { id: id.parse(req.params.id) }, select: { receipt: true, receiptMime: true },
  });
  if (!request?.receipt || !request.receiptMime) throw new HttpError(404, 'NOT_FOUND', 'Receipt was not found.');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.json({ mime: request.receiptMime, base64: Buffer.from(request.receipt).toString('base64') });
}));

const decision = z.discriminatedUnion('action', [
  z.object({ action: z.literal('VERIFY_RECEIPT') }).strict(),
  z.object({ action: z.literal('APPROVE') }).strict(),
  z.object({ action: z.literal('DISBURSE') }).strict(),
  z.object({ action: z.literal('REJECT'), reason: z.string().trim().min(3).max(500) }).strict(),
]);

adminWorkflowRoutes.post('/requests/:id/decision', endpoint(async (req, res) => {
  const input = decision.parse(req.body);
  const requestId = id.parse(req.params.id);
  const actor = req.user!;
  const updated = await ledgerTransaction(async (tx) => {
    const request = await tx.financialRequest.findUnique({ where: { id: requestId }, select: adminFieldsWithIds });
    if (!request) throw new HttpError(404, 'NOT_FOUND', 'Request was not found.');
    const { memberId, groupId, amountPaise, kind, status, paymentDate } = request;
    const data: Prisma.FinancialRequestUncheckedUpdateInput = {};
    const event = input.action;
    if (event === 'REJECT' && (status === 'PENDING' || status === 'APPROVED')) {
      Object.assign(data, {
        status: 'REJECTED', rejectionReason: input.reason, savingsPeriodKey: null, receiptKey: null, paymentReferenceKey: null,
      });
    } else if (event === 'VERIFY_RECEIPT' && status === 'PENDING' && request.receiptMime && !request.receiptVerifiedAt) {
      data.receiptVerifiedAt = new Date();
    } else if (event === 'APPROVE' && status === 'PENDING') {
      if (kind === 'LOAN') {
        if (!accountStatus(await memberInGroup(tx, memberId, groupId))) {
          throw new HttpError(409, 'MEMBER_UNAVAILABLE', 'Member or group is inactive.');
        }
        Object.assign(data, { status: 'APPROVED', ...await loanTerms(tx, amountPaise) });
      } else {
        if (!request.receiptVerifiedAt || !paymentDate) {
          throw new HttpError(409, 'RECEIPT_REQUIRED', 'Verify the receipt before posting the payment.');
        }
        const posted = kind === 'SAVINGS'
          ? await postSavings(tx, { memberId, groupId, amountPaise, date: paymentDate }, request.month!, request.year!)
          : (await postRepayment(tx, request.loanId!, amountPaise, paymentDate, memberId)).repayment;
        Object.assign(data, { status: 'POSTED', postedRecordId: posted.id });
      }
    } else if (event === 'DISBURSE' && kind === 'LOAN' && status === 'APPROVED') {
      if (!accountStatus(await memberInGroup(tx, memberId, groupId))) {
        throw new HttpError(409, 'MEMBER_UNAVAILABLE', 'Member or group is inactive.');
      }
      const loan = await postLoan(tx, { memberId, groupId, amountPaise, date: new Date() }, request.purpose!, request.durationMonths!, {
        interestRate: request.interestRate!, interestPaise: request.interestPaise!,
      });
      Object.assign(data, { status: 'DISBURSED', postedRecordId: loan.id });
    } else {
      throw new HttpError(409, 'INVALID_TRANSITION', 'This request has already changed or does not support that action.');
    }
    const result = await tx.financialRequest.update({ where: { id: requestId }, data, select: adminFields });
    await audit(tx, actor, event, requestId, input.action === 'REJECT' ? input.reason : result.postedRecordId ?? undefined);
    const account = await tx.user.findUnique({ where: { memberId }, select: { id: true } });
    if (account) {
      await tx.notification.create({
        data: { userId: account.id, requestId, kind, event: result.status === 'POSTED' ? 'POSTED' : event },
      });
    }
    return result;
  });
  res.json({ request: updated });
}));

const adminFieldsWithIds = { ...requestFields, memberId: true, groupId: true } satisfies Prisma.FinancialRequestSelect;

adminWorkflowRoutes.get('/audit', endpoint(async (req, res) => {
  const { page } = pageQuery.parse(req.query);
  res.json(paginated(await prisma.auditLog.findMany({ ...pagination(page), orderBy })));
}));

adminWorkflowRoutes.get('/member-accounts', endpoint(async (req, res) => {
  const { page, search } = pageQuery.extend({ search: z.string().trim().max(100).default('') }).parse(req.query);
  res.json(paginated(await prisma.member.findMany({
    ...pagination(page),
    where: search ? { OR: [{ name: { contains: search } }, { memberCode: { contains: search } }, { account: { email: { contains: search } } }] } : {},
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true, name: true, memberCode: true, status: true, group: { select: { name: true, status: true } },
      account: { select: accountFields },
    },
  })));
}));

const password = z.string().min(10).refine((value) => Buffer.byteLength(value) <= 72, 'Password must fit within 72 bytes.');
const email = z.string().trim().email().max(254).toLowerCase();
const accountChange = z.discriminatedUnion('action', [
  z.object({ action: z.literal('CREATE'), email, password }).strict(),
  z.object({ action: z.literal('UPDATE'), email: email.optional(), password: password.optional(), enabled: z.boolean().optional() }).strict(),
]);

adminWorkflowRoutes.put('/member-accounts/:id', endpoint(async (req, res) => {
  const memberId = id.parse(req.params.id);
  const input = accountChange.parse(req.body);
  const passwordHash = input.password ? await bcrypt.hash(input.password, 10) : undefined;
  const result = await ledgerTransaction(async (tx) => {
    const member = await memberInGroup(tx, memberId);
    const account = await tx.user.findUnique({ where: { memberId } });
    let updated;
    if (input.action === 'CREATE') {
      if (account) throw new HttpError(409, 'DUPLICATE', 'This member already has a login.');
      updated = await tx.user.create({
        data: { memberId, name: member.name, role: 'MEMBER', email: input.email, passwordHash: passwordHash! },
        select: accountFields,
      });
    } else {
      if (!account || account.role !== 'MEMBER') throw new HttpError(404, 'NOT_FOUND', 'Member account was not found.');
      const enabled = input.enabled ?? account.enabled;
      const changed = Boolean(passwordHash) || (input.email !== undefined && input.email !== account.email) || enabled !== account.enabled;
      if (!changed) throw new HttpError(400, 'INVALID_INPUT', 'Change the email, password, or account status.');
      updated = await tx.user.update({
        where: { id: account.id },
        data: { email: input.email, name: member.name, enabled, passwordHash, tokenVersion: { increment: 1 } },
        select: accountFields,
      });
    }
    const detail = input.action === 'CREATE' ? 'Created member login' : [
      input.email !== undefined && 'Email updated', passwordHash && 'Password changed',
      input.enabled !== undefined && (input.enabled ? 'Login enabled' : 'Login disabled'),
    ].filter(Boolean).join(', ');
    await audit(tx, req.user!, `MEMBER_ACCOUNT_${input.action}`, memberId, detail);
    return updated;
  });
  res.json({ account: result });
}));
