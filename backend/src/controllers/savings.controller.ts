import { Request, Response } from 'express';
import { z } from 'zod';
import { endpoint, HttpError } from '../http.js';
import { audit, ledgerTransaction, memberInGroup, postSavings } from '../ledger.js';
import { indiaDate, paymentDate } from '../dates.js';
import { rupees, toPaise } from '../money.js';
import { prisma } from '../prisma.js';

export const getSavingsSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const [currentYear, currentMonth] = indiaDate().split('-').map(Number);

    const totalAggregate = await prisma.savings.aggregate({
      _sum: { amount: true },
      _count: { id: true },
    });

    const thisMonthAggregate = await prisma.savings.aggregate({
      where: {
        month: currentMonth,
        year: currentYear,
      },
      _sum: { amount: true },
      _count: { id: true },
    });

    const totalActiveMembers = await prisma.member.count({ where: { status: 'Active' } });
    const paidThisMonthCount = thisMonthAggregate._count.id || 0;
    const pendingThisMonthCount = Math.max(0, totalActiveMembers - paidThisMonthCount);

    res.json({
      summary: {
        totalSavings: rupees(totalAggregate._sum.amount || 0),
        thisMonthSavings: rupees(thisMonthAggregate._sum.amount || 0),
        contributionsReceived: paidThisMonthCount,
        pendingContributions: pendingThisMonthCount,
        currentMonth,
        currentYear,
      },
    });
  } catch (error: any) {
    console.error('Savings summary error:', error);
    res.status(500).json({ error: 'Failed to calculate savings summary' });
  }
};

export const getAllSavings = async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupId, memberId, month, year } = req.query;

    const where: any = {};
    if (groupId && groupId !== 'all') where.groupId = String(groupId);
    if (memberId && memberId !== 'all') where.memberId = String(memberId);
    if (month && month !== 'all') where.month = Number(month);
    if (year && year !== 'all') where.year = Number(year);

    const savings = await prisma.savings.findMany({
      where,
      orderBy: { paymentDate: 'desc' },
      include: {
        member: { select: { id: true, name: true, memberCode: true } },
        group: { select: { id: true, name: true, groupCode: true } },
      },
    });

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    res.json({
      savings: savings.map((s) => ({
        id: s.id,
        date: s.paymentDate,
        memberName: s.member.name,
        memberCode: s.member.memberCode,
        memberId: s.member.id,
        groupName: s.group.name,
        groupCode: s.group.groupCode,
        groupId: s.group.id,
        month: `${monthNames[s.month - 1]} ${s.year}`,
        monthNumber: s.month,
        year: s.year,
        amount: rupees(s.amount),
        status: s.status,
      })),
    });
  } catch (error: any) {
    console.error('Get savings error:', error);
    res.status(500).json({ error: 'Failed to retrieve savings records' });
  }
};

export const getMonthlyContributionTracking = async (req: Request, res: Response): Promise<void> => {
  try {
    const [currentYear, currentMonth] = indiaDate().split('-').map(Number);
    const month = req.query.month ? Number(req.query.month) : currentMonth;
    const year = req.query.year ? Number(req.query.year) : currentYear;
    const groupId = req.query.groupId && req.query.groupId !== 'all' ? String(req.query.groupId) : undefined;

    const memberWhere: any = { status: 'Active' };
    if (groupId) memberWhere.groupId = groupId;

    const members = await prisma.member.findMany({
      where: memberWhere,
      orderBy: [{ groupId: 'asc' }, { name: 'asc' }],
      include: {
        group: { select: { id: true, name: true, groupCode: true, monthlyContribution: true } },
        savings: {
          where: { month, year },
          select: { id: true, amount: true, paymentDate: true, status: true },
        },
      },
    });

    let totalExpected = 0;
    let totalCollected = 0;
    let paidCount = 0;
    let pendingCount = 0;

    const trackingList = members.map((m) => {
      const saving = m.savings[0];
      const isPaid = !!saving;
      const expectedAmount = m.monthlyContribution || m.group.monthlyContribution;
      totalExpected += expectedAmount;

      if (isPaid) {
        totalCollected += saving.amount;
        paidCount++;
      } else {
        pendingCount++;
      }

      return {
        memberId: m.id,
        memberCode: m.memberCode,
        memberName: m.name,
        groupId: m.group.id,
        groupName: m.group.name,
        groupCode: m.group.groupCode,
        expectedAmount: rupees(expectedAmount),
        paidAmount: rupees(saving ? saving.amount : 0),
        paymentDate: saving ? saving.paymentDate : null,
        status: isPaid ? 'Paid' : 'Pending',
        savingsId: saving ? saving.id : null,
      };
    });

    res.json({
      month,
      year,
      totalExpected: rupees(totalExpected),
      totalCollected: rupees(totalCollected),
      paidCount,
      pendingCount,
      members: trackingList,
    });
  } catch (error: any) {
    console.error('Tracking matrix error:', error);
    res.status(500).json({ error: 'Failed to generate monthly contribution tracking matrix' });
  }
};

const contributionInput = z.object({
  memberId: z.string().min(1), groupId: z.string().min(1), amount: z.unknown(),
  month: z.coerce.number().int().min(1).max(12), year: z.coerce.number().int().min(1900).max(9999),
  date: z.string().optional(),
});

export const recordContribution = endpoint(async (req, res) => {
  const { memberId, groupId, month, year, amount, date } = contributionInput.parse(req.body);
  const amountPaise = toPaise(amount);
  const saved = await ledgerTransaction(async (tx) => {
    await memberInGroup(tx, memberId, groupId);
    const pending = await tx.financialRequest.findFirst({
      where: { memberId, month, year, kind: 'SAVINGS', status: 'PENDING' }, select: { id: true },
    });
    if (pending) throw new HttpError(409, 'DUPLICATE_SAVINGS', 'Review the pending member request for this period.');
    try {
      const saving = await postSavings(tx, { memberId, groupId, amountPaise, date: paymentDate(date) }, month, year);
      await audit(tx, req.user!, 'RECORD_SAVINGS', saving.id);
      return saving;
    } catch (error) {
      if (error instanceof HttpError && error.code === 'DUPLICATE_SAVINGS') {
        throw new HttpError(400, error.code, error.message);
      }
      throw error;
    }
  });
  res.status(201).json({ message: 'Contribution recorded successfully.', saving: { ...saved, amount: rupees(saved.amount) } });
});
