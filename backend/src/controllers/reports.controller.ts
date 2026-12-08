import { Request, Response } from 'express';
import { availablePaise, rupees } from '../money.js';
import { prisma } from '../prisma.js';

export const getSavingsReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const totalSavings = (await prisma.savings.aggregate({ _sum: { amount: true } }))._sum.amount || 0;

    // Group-wise savings
    const groups = await prisma.group.findMany({
      include: {
        savings: { select: { amount: true } },
        members: { select: { id: true } },
      },
    });

    const groupWise = groups.map((g) => ({
      groupId: g.id,
      groupCode: g.groupCode,
      groupName: g.name,
      totalSavings: rupees(g.savings.reduce((sum, s) => sum + s.amount, 0)),
      memberCount: g.members.length,
      averagePerMember:
        g.members.length > 0 ? Math.round(rupees(g.savings.reduce((sum, s) => sum + s.amount, 0)) / g.members.length) : 0,
    }));

    // Monthly savings
    const monthlyData = await prisma.savings.groupBy({
      by: ['year', 'month'],
      _sum: { amount: true },
      _count: { id: true },
      orderBy: [{ year: 'asc' }, { month: 'asc' }],
    });

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthly = monthlyData.map((m) => ({
      year: m.year,
      monthNumber: m.month,
      monthName: `${monthNames[m.month - 1]} ${m.year}`,
      amount: rupees(m._sum.amount || 0),
      contributionsCount: m._count.id,
    }));

    // Member-wise top savings
    const members = await prisma.member.findMany({
      include: {
        group: { select: { name: true, groupCode: true } },
        savings: { select: { amount: true } },
      },
    });

    const memberWise = members
      .map((m) => ({
        memberId: m.id,
        memberCode: m.memberCode,
        memberName: m.name,
        groupName: m.group.name,
        totalSavings: rupees(m.savings.reduce((sum, s) => sum + s.amount, 0)),
        contributionsCount: m.savings.length,
      }))
      .sort((a, b) => b.totalSavings - a.totalSavings);

    res.json({
      summary: {
        totalSavings: rupees(totalSavings),
        totalMembers: members.length,
        averageSavingPerMember: members.length > 0 ? Math.round(rupees(totalSavings) / members.length) : 0,
      },
      groupWise,
      monthly,
      memberWise,
    });
  } catch (error: any) {
    console.error('Savings report error:', error);
    res.status(500).json({ error: 'Failed to generate savings report' });
  }
};

export const getLoansReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const loans = await prisma.loan.findMany({
      include: {
        member: { select: { name: true, memberCode: true } },
        group: { select: { name: true, groupCode: true } },
      },
      orderBy: { loanDate: 'desc' },
    });

    const totalLoansIssued = loans.length;
    const totalPrincipalDisbursed = loans.reduce((sum, l) => sum + l.principalAmount, 0);
    const totalInterestEarned = loans.reduce((sum, l) => sum + l.interestAmount, 0);
    const totalOutstanding = loans.reduce((sum, l) => sum + l.outstandingAmount, 0);
    const totalRepaid = loans.reduce((sum, l) => sum + l.amountRepaid, 0);

    const activeLoans = loans.filter((l) => l.status === 'Active').length;
    const partiallyPaidLoans = loans.filter((l) => l.status === 'Partially Paid').length;
    const fullyPaidLoans = loans.filter((l) => l.status === 'Fully Paid').length;

    // Status breakdown
    const statusBreakdown = [
      { status: 'Active', count: activeLoans },
      { status: 'Partially Paid', count: partiallyPaidLoans },
      { status: 'Fully Paid', count: fullyPaidLoans },
    ];

    res.json({
      summary: {
        totalLoansIssued,
        totalPrincipalDisbursed: rupees(totalPrincipalDisbursed),
        totalInterestEarned: rupees(totalInterestEarned),
        totalOutstanding: rupees(totalOutstanding),
        totalRepaid: rupees(totalRepaid),
        activeLoans,
        partiallyPaidLoans,
        fullyPaidLoans,
      },
      statusBreakdown,
      loans: loans.map((l) => ({
        id: l.id,
        loanCode: l.loanCode,
        memberName: l.member.name,
        memberCode: l.member.memberCode,
        groupName: l.group.name,
        principalAmount: rupees(l.principalAmount),
        interestRate: l.interestRate,
        interestAmount: rupees(l.interestAmount),
        totalPayable: rupees(l.totalPayable),
        amountRepaid: rupees(l.amountRepaid),
        outstandingAmount: rupees(l.outstandingAmount),
        status: l.status,
        loanDate: l.loanDate,
        purpose: l.purpose,
      })),
    });
  } catch (error: any) {
    console.error('Loans report error:', error);
    res.status(500).json({ error: 'Failed to generate loans report' });
  }
};

export const getRepaymentsReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const repayments = await prisma.repayment.findMany({
      include: {
        member: { select: { name: true, memberCode: true } },
        group: { select: { name: true, groupCode: true } },
        loan: { select: { loanCode: true, totalPayable: true, outstandingAmount: true } },
      },
      orderBy: { paymentDate: 'desc' },
    });

    const totalRepaymentsAmount = repayments.reduce((sum, r) => sum + r.amount, 0);
    const totalRepaymentsCount = repayments.length;

    // Group-wise repayments
    const groups = await prisma.group.findMany({
      include: {
        repayments: { select: { amount: true } },
      },
    });

    const groupWise = groups.map((g) => ({
      groupId: g.id,
      groupName: g.name,
      groupCode: g.groupCode,
      totalRepaid: rupees(g.repayments.reduce((sum, r) => sum + r.amount, 0)),
      count: g.repayments.length,
    }));

    res.json({
      summary: {
        totalRepaymentsAmount: rupees(totalRepaymentsAmount),
        totalRepaymentsCount,
      },
      groupWise,
      repayments: repayments.map((r) => ({
        id: r.id,
        repaymentCode: r.repaymentCode,
        date: r.paymentDate,
        memberName: r.member.name,
        memberCode: r.member.memberCode,
        groupName: r.group.name,
        loanCode: r.loan.loanCode,
        amount: rupees(r.amount),
        remainingBalance: rupees(r.loan.outstandingAmount),
      })),
    });
  } catch (error: any) {
    console.error('Repayments report error:', error);
    res.status(500).json({ error: 'Failed to generate repayments report' });
  }
};

export const getGroupPerformance = async (req: Request, res: Response): Promise<void> => {
  try {
    const groups = await prisma.group.findMany({
      include: {
        members: { select: { id: true } },
        savings: { select: { amount: true } },
        loans: { select: { principalAmount: true, interestAmount: true, outstandingAmount: true, amountRepaid: true, status: true } },
        repayments: { select: { amount: true } },
      },
    });

    const comparison = groups.map((g) => {
      const totalSavings = g.savings.reduce((sum, s) => sum + s.amount, 0);
      const totalLoansDisbursed = g.loans.reduce((sum, l) => sum + l.principalAmount, 0);
      const totalRepaid = g.repayments.reduce((sum, r) => sum + r.amount, 0);
      const outstandingLoans = g.loans
        .filter((l) => l.status === 'Active' || l.status === 'Partially Paid')
        .reduce((sum, l) => sum + l.outstandingAmount, 0);
      const availableFund = availablePaise(totalSavings, totalLoansDisbursed, totalRepaid);

      return {
        groupId: g.id,
        groupCode: g.groupCode,
        name: g.name,
        memberCount: g.members.length,
        totalSavings: rupees(totalSavings),
        totalLoansDisbursed: rupees(totalLoansDisbursed),
        totalRepaid: rupees(totalRepaid),
        outstandingLoans: rupees(outstandingLoans),
        availableFund: rupees(availableFund),
        repaymentRate: totalLoansDisbursed > 0 ? Math.round((totalRepaid / totalLoansDisbursed) * 100) : 100,
      };
    });

    res.json({ performance: comparison });
  } catch (error: any) {
    console.error('Group performance error:', error);
    res.status(500).json({ error: 'Failed to generate group performance metrics' });
  }
};
