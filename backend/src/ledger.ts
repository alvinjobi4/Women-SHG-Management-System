import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { HttpError } from './http.js';
import { availablePaise, loanInterest, rateBasisPoints } from './money.js';
import { prisma } from './prisma.js';
import { AuthUser } from './middleware/auth.js';

export type Tx = Prisma.TransactionClient;
type Posting = { memberId: string; groupId: string; amountPaise: number; date: Date };
const code = (prefix: string) => `${prefix}-${randomUUID().toUpperCase()}`;

export function accountStatus(member: { status: string; group: { status: string } } | null) {
  return member?.status === 'Active' && member.group.status === 'Active';
}

// Start with a write to acquire SQLite's writer lock before reading balances.
export function ledgerTransaction<T>(work: (tx: Tx) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`UPDATE "Group" SET "status" = "status" WHERE "id" = (SELECT "id" FROM "Group" LIMIT 1)`;
    return work(tx);
  }, { timeout: 10000 });
}

export function audit(tx: Tx, actor: AuthUser, action: string, targetId: string, detail?: string) {
  return tx.auditLog.create({ data: { actorId: actor.id, actorName: actor.name, action, targetId, detail } });
}

export async function memberInGroup(tx: Tx, memberId: string, groupId?: string) {
  const member = await tx.member.findUnique({ where: { id: memberId }, include: { group: true } });
  if (!member || (groupId && member.groupId !== groupId)) {
    throw new HttpError(404, 'MEMBER_UNAVAILABLE', 'Member does not belong to this group.');
  }
  return member;
}

export async function fundBalance(tx: Tx, groupId: string) {
  const [savings, loans, repayments] = await Promise.all([
    tx.savings.aggregate({ where: { groupId }, _sum: { amount: true } }),
    tx.loan.aggregate({ where: { groupId }, _sum: { principalAmount: true, outstandingAmount: true } }),
    tx.repayment.aggregate({ where: { groupId }, _sum: { amount: true } }),
  ]);
  const totalSavings = savings._sum.amount ?? 0;
  const outstandingLoans = loans._sum.outstandingAmount ?? 0;
  const availableFund = availablePaise(totalSavings, loans._sum.principalAmount ?? 0, repayments._sum.amount ?? 0);
  return { totalSavings, outstandingLoans, availableFund };
}

function transaction(tx: Tx, posting: Posting, type: string, referenceId: string) {
  return tx.transaction.create({
    data: {
      transactionCode: code('TXN'), memberId: posting.memberId, groupId: posting.groupId,
      type, amount: posting.amountPaise, referenceId, date: posting.date,
    },
  });
}

export async function postSavings(tx: Tx, posting: Posting, month: number, year: number) {
  const { memberId, groupId, amountPaise, date } = posting;
  const existing = await tx.savings.findUnique({ where: { memberId_month_year: { memberId, month, year } } });
  if (existing) throw new HttpError(409, 'DUPLICATE_SAVINGS', 'A contribution already exists for this month.');
  const savings = await tx.savings.create({
    data: { memberId, groupId, amount: amountPaise, month, year, paymentDate: date },
    include: { member: { select: { name: true, memberCode: true } }, group: { select: { name: true, groupCode: true } } },
  });
  await transaction(tx, posting, 'Savings', savings.id);
  return savings;
}

export async function loanTerms(tx: Tx, amountPaise: number, overrideRate?: unknown, enforceMax = true) {
  const settings = await tx.setting.findUnique({ where: { id: 'global-settings' } });
  if (enforceMax && amountPaise > (settings?.maxLoanAmount ?? 5_000_000)) {
    throw new HttpError(400, 'LOAN_LIMIT', 'Loan amount exceeds the configured maximum.');
  }
  const rate = rateBasisPoints(overrideRate ?? settings?.defaultInterestRate ?? 1);
  return { interestRate: rate / 100, interestPaise: loanInterest(amountPaise, rate) };
}

export async function postLoan(
  tx: Tx, posting: Posting, purpose: string, durationMonths: number,
  terms: { interestRate: number; interestPaise: number }, overrideFunds = false,
) {
  const { memberId, groupId, amountPaise, date } = posting;
  const { availableFund } = await fundBalance(tx, groupId);
  if (availableFund < amountPaise && !overrideFunds) {
    throw new HttpError(409, 'INSUFFICIENT_FUNDS', 'The group has insufficient available funds.');
  }
  const totalPayable = amountPaise + terms.interestPaise;
  const loan = await tx.loan.create({
    data: {
      loanCode: code('LN'), memberId, groupId, principalAmount: amountPaise, interestRate: terms.interestRate,
      interestAmount: terms.interestPaise, totalPayable, outstandingAmount: totalPayable,
      loanDate: date, purpose, repaymentDuration: durationMonths,
    },
    include: { member: { select: { name: true, memberCode: true } }, group: { select: { name: true, groupCode: true } } },
  });
  await transaction(tx, posting, 'Loan Disbursement', loan.id);
  return loan;
}

export async function repayableLoan(tx: Tx, loanId: string, amountPaise: number, memberId?: string) {
  const loan = await tx.loan.findFirst({ where: { id: loanId, memberId } });
  if (!loan) throw new HttpError(404, 'LOAN_UNAVAILABLE', 'Loan was not found.');
  if (loan.status === 'Fully Paid' || loan.outstandingAmount < amountPaise) {
    throw new HttpError(409, 'EXCESS_REPAYMENT', 'Repayment exceeds the current outstanding balance.');
  }
  return loan;
}

export async function postRepayment(tx: Tx, loanId: string, amountPaise: number, date: Date, memberScope?: string) {
  const loan = await repayableLoan(tx, loanId, amountPaise, memberScope);
  const { memberId, groupId } = loan;
  const repayment = await tx.repayment.create({
    data: { repaymentCode: code('REP'), loanId, memberId, groupId, amount: amountPaise, paymentDate: date },
  });
  const outstanding = loan.outstandingAmount - amountPaise;
  const updatedLoan = await tx.loan.update({
    where: { id: loanId },
    data: {
      amountRepaid: { increment: amountPaise }, outstandingAmount: outstanding,
      status: outstanding === 0 ? 'Fully Paid' : 'Partially Paid',
    },
  });
  await transaction(tx, { memberId, groupId, amountPaise, date }, 'Loan Repayment', repayment.id);
  return { repayment, updatedLoan };
}
