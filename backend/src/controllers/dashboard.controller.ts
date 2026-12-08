import { Request, Response } from 'express';
import { rupees } from '../money.js';
import { indiaDate } from '../dates.js';
import { prisma } from '../prisma.js';

export const getDashboardStats = async (req: Request, res: Response): Promise<void> => {
  try {
    // 1. Live KPI calculations
    const totalGroups = await prisma.group.count();
    const totalMembers = await prisma.member.count({ where: { status: 'Active' } });

    const savingsAggregate = await prisma.savings.aggregate({
      _sum: { amount: true },
    });
    const totalSavings = savingsAggregate._sum.amount || 0;

    const activeLoansCount = await prisma.loan.count({
      where: {
        status: { in: ['Active', 'Partially Paid'] },
      },
    });

    const outstandingAggregate = await prisma.loan.aggregate({
      where: {
        status: { in: ['Active', 'Partially Paid'] },
      },
      _sum: { outstandingAmount: true },
    });
    const outstandingLoans = outstandingAggregate._sum.outstandingAmount || 0;

    const interestAggregate = await prisma.loan.aggregate({
      _sum: { interestAmount: true },
    });
    const totalInterest = interestAggregate._sum.interestAmount || 0;

    // Repayments sum
    const repaymentsAggregate = await prisma.repayment.aggregate({
      _sum: { amount: true },
    });
    const totalRepayments = repaymentsAggregate._sum.amount || 0;

    // 2. Monthly Savings Chart (Last 6 months)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const [currentYear, currentMonth] = indiaDate().split('-').map(Number);
    const periods = Array.from({ length: 6 }, (_, index) => {
      const monthStart = new Date(Date.UTC(currentYear, currentMonth - 6 + index, 1));
      return { year: monthStart.getUTCFullYear(), month: monthStart.getUTCMonth() + 1 };
    });

    const savingsByMonth = await prisma.savings.groupBy({
      by: ['month', 'year'],
      where: { OR: periods },
      _sum: { amount: true },
    });

    const monthlySavingsChart = periods.map(({ year, month }) => {
      const match = savingsByMonth.find((item) => item.month === month && item.year === year);
      return {
        month: `${monthNames[month - 1]} ${year}`,
        shortMonth: monthNames[month - 1],
        amount: rupees(match?._sum.amount || 0),
      };
    });

    // 3. Loans vs Repayments Comparison
    const allLoans = await prisma.loan.findMany({
      select: {
        principalAmount: true,
        loanDate: true,
      },
    });

    const allRepayments = await prisma.repayment.findMany({
      select: {
        amount: true,
        paymentDate: true,
      },
    });

    const loansVsRepaymentsChart = periods.map(({ month, year }) => {
      const period = `${year}-${String(month).padStart(2, '0')}`;
      const loansInMonth = allLoans
        .filter((loan) => indiaDate(loan.loanDate).startsWith(period))
        .reduce((sum, l) => sum + l.principalAmount, 0);

      const repaymentsInMonth = allRepayments
        .filter((repayment) => indiaDate(repayment.paymentDate).startsWith(period))
        .reduce((sum, r) => sum + r.amount, 0);

      return {
        month: monthNames[month - 1],
        loansIssued: rupees(loansInMonth),
        repaymentsReceived: rupees(repaymentsInMonth),
      };
    });

    // 4. Group Savings Chart (Compare total savings of Shakti, Jyothi, Sneha)
    const groups = await prisma.group.findMany({
      include: {
        savings: {
          select: { amount: true },
        },
        members: {
          select: { id: true },
        },
      },
    });

    const groupSavingsChart = groups.map((g) => {
      const groupTotal = g.savings.reduce((sum, s) => sum + s.amount, 0);
      return {
        groupId: g.id,
        groupCode: g.groupCode,
        name: g.name,
        totalSavings: rupees(groupTotal),
        membersCount: g.members.length,
      };
    });

    // 5. Recent 10 Transactions
    const recentTransactions = await prisma.transaction.findMany({
      take: 10,
      orderBy: { date: 'desc' },
      include: {
        member: {
          select: { name: true, memberCode: true },
        },
        group: {
          select: { name: true, groupCode: true },
        },
      },
    });

    res.json({
      cards: {
        totalGroups,
        totalMembers,
        totalSavings: rupees(totalSavings),
        activeLoans: activeLoansCount,
        outstandingLoans: rupees(outstandingLoans),
        interestCollected: rupees(totalInterest),
        totalRepayments: rupees(totalRepayments),
      },
      charts: {
        monthlySavings: monthlySavingsChart,
        loansVsRepayments: loansVsRepaymentsChart,
        groupSavings: groupSavingsChart,
      },
      recentTransactions: recentTransactions.map((tx) => ({
        id: tx.id,
        transactionCode: tx.transactionCode,
        date: tx.date,
        member: tx.member ? tx.member.name : 'N/A',
        memberCode: tx.member ? tx.member.memberCode : null,
        group: tx.group.name,
        groupCode: tx.group.groupCode,
        type: tx.type,
        amount: rupees(tx.amount),
        status: tx.status,
      })),
    });
  } catch (error: any) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to compute dashboard metrics' });
  }
};
