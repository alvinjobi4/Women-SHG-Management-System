import { Request, Response } from 'express';
import { z } from 'zod';
import { endpoint, HttpError } from '../http.js';
import { audit, fundBalance, ledgerTransaction, loanTerms, memberInGroup, postLoan } from '../ledger.js';
import { paymentDate } from '../dates.js';
import { rupees, toPaise } from '../money.js';
import { prisma } from '../prisma.js';

export const getAllLoans = async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupId, memberId, status } = req.query;

    const where: any = {};
    if (groupId && groupId !== 'all') where.groupId = String(groupId);
    if (memberId && memberId !== 'all') where.memberId = String(memberId);
    if (status && status !== 'all') where.status = String(status);

    const loans = await prisma.loan.findMany({
      where,
      orderBy: { loanDate: 'desc' },
      include: {
        member: { select: { id: true, name: true, memberCode: true } },
        group: { select: { id: true, name: true, groupCode: true } },
        repayments: {
          select: { id: true, amount: true, paymentDate: true },
        },
      },
    });

    res.json({
      loans: loans.map((l) => ({
        id: l.id,
        loanCode: l.loanCode,
        memberId: l.member.id,
        memberName: l.member.name,
        memberCode: l.member.memberCode,
        groupId: l.group.id,
        groupName: l.group.name,
        groupCode: l.group.groupCode,
        principalAmount: rupees(l.principalAmount),
        interestRate: l.interestRate,
        interestAmount: rupees(l.interestAmount),
        totalPayable: rupees(l.totalPayable),
        amountRepaid: rupees(l.amountRepaid),
        outstandingAmount: rupees(l.outstandingAmount),
        loanDate: l.loanDate,
        purpose: l.purpose,
        repaymentDuration: l.repaymentDuration,
        status: l.status,
        repaymentCount: l.repayments.length,
      })),
    });
  } catch (error: any) {
    console.error('Get loans error:', error);
    res.status(500).json({ error: 'Failed to retrieve loan records' });
  }
};

export const getLoanById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const loan = await prisma.loan.findUnique({
      where: { id },
      include: {
        member: true,
        group: true,
        repayments: {
          orderBy: { paymentDate: 'desc' },
        },
      },
    });

    if (!loan) {
      res.status(404).json({ error: 'Loan not found' });
      return;
    }

    const progressPercentage =
      loan.totalPayable > 0 ? Math.min(100, Math.round((loan.amountRepaid / loan.totalPayable) * 100)) : 0;

    res.json({
      loan: {
        id: loan.id,
        loanCode: loan.loanCode,
        memberId: loan.memberId,
        memberName: loan.member.name,
        memberCode: loan.member.memberCode,
        memberPhone: loan.member.phone,
        groupId: loan.groupId,
        groupName: loan.group.name,
        groupCode: loan.group.groupCode,
        principalAmount: rupees(loan.principalAmount),
        interestRate: loan.interestRate,
        interestAmount: rupees(loan.interestAmount),
        totalPayable: rupees(loan.totalPayable),
        amountRepaid: rupees(loan.amountRepaid),
        outstandingAmount: rupees(loan.outstandingAmount),
        loanDate: loan.loanDate,
        purpose: loan.purpose,
        repaymentDuration: loan.repaymentDuration,
        status: loan.status,
        createdAt: loan.createdAt,
        progress: {
          totalPayable: rupees(loan.totalPayable),
          amountRepaid: rupees(loan.amountRepaid),
          outstandingAmount: rupees(loan.outstandingAmount),
          percentage: progressPercentage,
        },
        repayments: loan.repayments.map((r) => ({
          id: r.id,
          repaymentCode: r.repaymentCode,
          amount: rupees(r.amount),
          paymentDate: r.paymentDate,
        })),
      },
    });
  } catch (error: any) {
    console.error('Get loan by id error:', error);
    res.status(500).json({ error: 'Failed to retrieve loan details' });
  }
};

export const checkFundAvailability = endpoint(async (req, res) => {
  const { groupId, requestedAmount } = z.object({
    groupId: z.string().min(1), requestedAmount: z.string().optional(),
  }).parse(req.query);
  const group = await prisma.group.findUnique({ where: { id: groupId }, select: { name: true } });
  if (!group) throw new HttpError(404, 'NOT_FOUND', 'Group not found.');
  const { totalSavings, outstandingLoans, availableFund } = await fundBalance(prisma, groupId);
  const amount = requestedAmount && Number(requestedAmount) !== 0 ? toPaise(requestedAmount) : 0;
  res.json({
    groupId, groupName: group.name,
    totalSavings: rupees(totalSavings), outstandingLoans: rupees(outstandingLoans), availableFund: rupees(availableFund),
    requestedAmount: rupees(amount), isSufficient: availableFund >= amount, remainingFund: rupees(availableFund - amount),
  });
});

const loanInput = z.object({
  memberId: z.string().min(1), groupId: z.string().min(1), principalAmount: z.unknown(), interestRate: z.unknown(),
  loanDate: z.string().optional(), purpose: z.string().trim().min(1).max(500),
  repaymentDuration: z.coerce.number().int().min(1).max(120), overrideInsufficientFund: z.boolean().optional(),
});

export const issueLoan = endpoint(async (req, res) => {
  const { memberId, groupId, principalAmount, interestRate, loanDate, purpose, repaymentDuration, overrideInsufficientFund } = loanInput.parse(req.body);
  const amountPaise = toPaise(principalAmount);
  const result = await ledgerTransaction(async (tx) => {
    await memberInGroup(tx, memberId, groupId);
    const terms = await loanTerms(tx, amountPaise, interestRate, false);
    const { availableFund } = await fundBalance(tx, groupId);
    if (amountPaise > availableFund && !overrideInsufficientFund) return { availableFund };
    const loan = await postLoan(tx, { memberId, groupId, amountPaise, date: paymentDate(loanDate) }, purpose, repaymentDuration, terms, overrideInsufficientFund);
    await audit(tx, req.user!, 'RECORD_DISBURSEMENT', loan.id, overrideInsufficientFund ? 'Admin fund override selected' : undefined);
    return { loan };
  });
  if (!result.loan) {
    return res.status(400).json({
      error: 'Insufficient group funds.', availableFund: rupees(result.availableFund), requestedAmount: rupees(amountPaise),
      shortfall: rupees(amountPaise - result.availableFund), requiresOverride: true,
    });
  }
  const loan = result.loan;
  return res.status(201).json({ message: 'Loan issued successfully.', loan: {
    ...loan, principalAmount: rupees(loan.principalAmount), interestAmount: rupees(loan.interestAmount),
    totalPayable: rupees(loan.totalPayable), amountRepaid: rupees(loan.amountRepaid), outstandingAmount: rupees(loan.outstandingAmount),
  } });
});
