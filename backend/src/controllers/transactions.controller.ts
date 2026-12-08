import { Request, Response } from 'express';
import { rupees } from '../money.js';
import { prisma } from '../prisma.js';

export const getAllTransactions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupId, memberId, type, startDate, endDate } = req.query;

    const where: any = {};
    if (groupId && groupId !== 'all') where.groupId = String(groupId);
    if (memberId && memberId !== 'all') where.memberId = String(memberId);
    if (type && type !== 'all') where.type = String(type);

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(String(startDate));
      if (endDate) {
        const d = new Date(String(endDate));
        d.setHours(23, 59, 59, 999);
        where.date.lte = d;
      }
    }

    const transactions = await prisma.transaction.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        member: { select: { id: true, name: true, memberCode: true } },
        group: { select: { id: true, name: true, groupCode: true } },
      },
    });

    res.json({
      transactions: transactions.map((t) => ({
        id: t.id,
        transactionCode: t.transactionCode,
        date: t.date,
        memberName: t.member ? t.member.name : 'Group General',
        memberCode: t.member ? t.member.memberCode : null,
        memberId: t.member ? t.member.id : null,
        groupName: t.group.name,
        groupCode: t.group.groupCode,
        groupId: t.group.id,
        type: t.type,
        amount: rupees(t.amount),
        referenceId: t.referenceId,
        status: t.status,
      })),
    });
  } catch (error: any) {
    console.error('Get transactions error:', error);
    res.status(500).json({ error: 'Failed to retrieve transactions' });
  }
};
