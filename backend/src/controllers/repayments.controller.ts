import { Request, Response } from 'express';
import { z } from 'zod';
import { endpoint, HttpError } from '../http.js';
import { audit, ledgerTransaction, postRepayment } from '../ledger.js';
import { paymentDate } from '../dates.js';
import { rupees, toPaise } from '../money.js';
import { prisma } from '../prisma.js';

export const getAllRepayments = async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupId, memberId, loanId } = req.query;

    const where: any = {};
    if (groupId && groupId !== 'all') where.groupId = String(groupId);
    if (memberId && memberId !== 'all') where.memberId = String(memberId);
    if (loanId && loanId !== 'all') where.loanId = String(loanId);

    const repayments = await prisma.repayment.findMany({
      where,
      orderBy: { paymentDate: 'desc' },
      include: {
        member: { select: { id: true, name: true, memberCode: true } },
        group: { select: { id: true, name: true, groupCode: true } },
        loan: {
          select: {
            id: true,
            loanCode: true,
            outstandingAmount: true,
            totalPayable: true,
            status: true,
          },
        },
      },
    });

    res.json({
      repayments: repayments.map((r) => ({
        id: r.id,
        repaymentCode: r.repaymentCode,
        loanId: r.loan.id,
        loanCode: r.loan.loanCode,
        memberId: r.member.id,
        memberName: r.member.name,
        memberCode: r.member.memberCode,
        groupId: r.group.id,
        groupName: r.group.name,
        groupCode: r.group.groupCode,
        paymentDate: r.paymentDate,
        amount: rupees(r.amount),
        remainingBalance: rupees(r.loan.outstandingAmount),
        status: r.loan.status,
      })),
    });
  } catch (error: any) {
    console.error('Get repayments error:', error);
    res.status(500).json({ error: 'Failed to retrieve repayments' });
  }
};

const repaymentInput = z.object({
  loanId: z.string().min(1), amount: z.unknown(), paymentDate: z.string().optional(),
});

export const recordRepayment = endpoint(async (req, res) => {
  const input = repaymentInput.parse(req.body);
  const amountPaise = toPaise(input.amount);
  const date = paymentDate(input.paymentDate);
  const { repayment, updatedLoan } = await ledgerTransaction(async (tx) => {
    try {
      const result = await postRepayment(tx, input.loanId, amountPaise, date);
      await audit(tx, req.user!, 'RECORD_REPAYMENT', result.repayment.id);
      return result;
    } catch (error) {
      if (error instanceof HttpError && error.code === 'EXCESS_REPAYMENT') {
        throw new HttpError(400, error.code, error.message);
      }
      throw error;
    }
  });
  res.status(201).json({
    message: 'Repayment recorded successfully.', repayment: { ...repayment, amount: rupees(repayment.amount) },
    updatedLoan: {
      ...updatedLoan, principalAmount: rupees(updatedLoan.principalAmount), interestAmount: rupees(updatedLoan.interestAmount),
      totalPayable: rupees(updatedLoan.totalPayable), amountRepaid: rupees(updatedLoan.amountRepaid),
      outstandingAmount: rupees(updatedLoan.outstandingAmount),
    },
  });
});
