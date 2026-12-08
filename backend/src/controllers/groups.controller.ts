import { Request, Response } from 'express';
import { availablePaise, rupees, toPaise } from '../money.js';
import { fundBalance } from '../ledger.js';
import { HttpError } from '../http.js';
import { prisma } from '../prisma.js';

export const getAllGroups = async (req: Request, res: Response): Promise<void> => {
  try {
    const groups = await prisma.group.findMany({
      orderBy: { groupCode: 'asc' },
      include: {
        members: {
          select: { id: true, status: true },
        },
        savings: {
          select: { amount: true },
        },
        repayments: { select: { amount: true } },
        loans: {
          select: {
            id: true,
            status: true,
            principalAmount: true,
            outstandingAmount: true,
          },
        },
      },
    });

    const enrichedGroups = groups.map((g) => {
      const activeMembers = g.members.filter((m) => m.status === 'Active').length;
      const totalSavings = g.savings.reduce((acc, s) => acc + s.amount, 0);

      const activeLoansList = g.loans.filter((l) => l.status === 'Active' || l.status === 'Partially Paid');
      const activeLoansCount = activeLoansList.length;
      const outstandingLoans = activeLoansList.reduce((acc, l) => acc + l.outstandingAmount, 0);

      const disbursed = g.loans.reduce((sum, loan) => sum + loan.principalAmount, 0);
      const repaid = g.repayments.reduce((sum, payment) => sum + payment.amount, 0);
      const availableFund = availablePaise(totalSavings, disbursed, repaid);

      return {
        id: g.id,
        groupCode: g.groupCode,
        name: g.name,
        formationDate: g.formationDate,
        monthlyContribution: rupees(g.monthlyContribution),
        bankReference: g.bankReference,
        description: g.description,
        status: g.status,
        createdAt: g.createdAt,
        memberCount: activeMembers,
        totalMembers: g.members.length,
        totalSavings: rupees(totalSavings),
        activeLoans: activeLoansCount,
        totalLoansIssued: g.loans.length,
        outstandingLoans: rupees(outstandingLoans),
        availableFund: rupees(availableFund),
      };
    });

    res.json({ groups: enrichedGroups });
  } catch (error: any) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Failed to retrieve self-help groups' });
  }
};

export const getGroupById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        members: {
          orderBy: { name: 'asc' },
          include: {
            savings: { select: { amount: true } },
            loans: { select: { id: true, status: true, outstandingAmount: true, totalPayable: true } },
          },
        },
        savings: {
          orderBy: { paymentDate: 'desc' },
          take: 30,
          include: {
            member: { select: { name: true, memberCode: true } },
          },
        },
        loans: {
          orderBy: { loanDate: 'desc' },
          include: {
            member: { select: { name: true, memberCode: true } },
            repayments: { select: { amount: true } },
          },
        },
        transactions: {
          orderBy: { date: 'desc' },
          take: 30,
          include: {
            member: { select: { name: true, memberCode: true } },
          },
        },
      },
    });

    if (!group) {
      res.status(404).json({ error: 'Self-help group not found' });
      return;
    }

    const { totalSavings, availableFund } = await fundBalance(prisma, id);
    const activeLoans = group.loans.filter((l) => l.status === 'Active' || l.status === 'Partially Paid');
    const outstandingLoans = activeLoans.reduce((acc, l) => acc + l.outstandingAmount, 0);
    const totalLoansAmount = group.loans.reduce((acc, l) => acc + l.principalAmount, 0);
    const totalInterestCollected = group.loans.reduce((acc, l) => acc + l.interestAmount, 0);

    const enrichedMembers = group.members.map((m) => {
      const memberSavings = m.savings.reduce((acc, s) => acc + s.amount, 0);
      const activeLoan = m.loans.find((l) => l.status === 'Active' || l.status === 'Partially Paid');
      return {
        id: m.id,
        memberCode: m.memberCode,
        name: m.name,
        phone: m.phone,
        address: m.address,
        joinDate: m.joinDate,
        monthlyContribution: rupees(m.monthlyContribution),
        status: m.status,
        totalSavings: rupees(memberSavings),
        hasActiveLoan: !!activeLoan,
        activeLoanOutstanding: rupees(activeLoan ? activeLoan.outstandingAmount : 0),
      };
    });

    res.json({
      group: {
        id: group.id,
        groupCode: group.groupCode,
        name: group.name,
        formationDate: group.formationDate,
        monthlyContribution: rupees(group.monthlyContribution),
        bankReference: group.bankReference,
        description: group.description,
        status: group.status,
        createdAt: group.createdAt,
        summary: {
          memberCount: group.members.length,
          totalSavings: rupees(totalSavings),
          totalLoansAmount: rupees(totalLoansAmount),
          activeLoansCount: activeLoans.length,
          outstandingLoans: rupees(outstandingLoans),
          interestCollected: rupees(totalInterestCollected),
          availableFund: rupees(availableFund),
        },
        members: enrichedMembers,
        savings: group.savings.map((s) => ({
          id: s.id,
          month: s.month,
          year: s.year,
          amount: rupees(s.amount),
          paymentDate: s.paymentDate,
          status: s.status,
          memberName: s.member.name,
          memberCode: s.member.memberCode,
        })),
        loans: group.loans.map((l) => ({
          id: l.id,
          loanCode: l.loanCode,
          memberName: l.member.name,
          memberCode: l.member.memberCode,
          principalAmount: rupees(l.principalAmount),
          interestRate: l.interestRate,
          interestAmount: rupees(l.interestAmount),
          totalPayable: rupees(l.totalPayable),
          amountRepaid: rupees(l.amountRepaid),
          outstandingAmount: rupees(l.outstandingAmount),
          loanDate: l.loanDate,
          purpose: l.purpose,
          status: l.status,
        })),
        transactions: group.transactions.map((tx) => ({
          id: tx.id,
          transactionCode: tx.transactionCode,
          date: tx.date,
          memberName: tx.member ? tx.member.name : 'N/A',
          memberCode: tx.member ? tx.member.memberCode : null,
          type: tx.type,
          amount: rupees(tx.amount),
          status: tx.status,
        })),
      },
    });
  } catch (error: any) {
    console.error('Get group by id error:', error);
    res.status(500).json({ error: 'Failed to retrieve group details' });
  }
};

export const createGroup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, groupCode, formationDate, monthlyContribution, bankReference, description } = req.body;

    if (!name || !groupCode || !monthlyContribution) {
      res.status(400).json({ error: 'Group name, code, and monthly contribution are required.' });
      return;
    }

    const existing = await prisma.group.findUnique({
      where: { groupCode: groupCode.trim().toUpperCase() },
    });

    if (existing) {
      res.status(400).json({ error: `Group code "${groupCode}" already exists. Please choose a unique code.` });
      return;
    }

    // Mask bank reference if provided to comply with security guidelines
    let maskedBank = bankReference ? bankReference.trim() : 'SHG-ACC-XXXX';
    if (!maskedBank.includes('XXXX')) {
      const last4 = maskedBank.slice(-4);
      maskedBank = `BANK-XXXX-${last4 || '0000'}`;
    }

    const group = await prisma.group.create({
      data: {
        name: name.trim(),
        groupCode: groupCode.trim().toUpperCase(),
        formationDate: formationDate ? new Date(formationDate) : new Date(),
        monthlyContribution: toPaise(monthlyContribution),
        bankReference: maskedBank,
        description: description ? description.trim() : '',
        status: 'Active',
      },
    });

    res.status(201).json({ message: 'Group created successfully', group: { ...group, monthlyContribution: rupees(group.monthlyContribution) } });
  } catch (error: any) {
    if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
    console.error('Create group error:', error);
    res.status(500).json({ error: 'Failed to create group' });
  }
};

export const updateGroup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, monthlyContribution, description, status } = req.body;

    const existing = await prisma.group.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    const updated = await prisma.group.update({
      where: { id },
      data: {
        name: name !== undefined ? name.trim() : existing.name,
        monthlyContribution: monthlyContribution !== undefined ? toPaise(monthlyContribution) : existing.monthlyContribution,
        description: description !== undefined ? description.trim() : existing.description,
        status: status !== undefined ? status : existing.status,
      },
    });

    res.json({ message: 'Group updated successfully', group: { ...updated, monthlyContribution: rupees(updated.monthlyContribution) } });
  } catch (error: any) {
    if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
    console.error('Update group error:', error);
    res.status(500).json({ error: 'Failed to update group' });
  }
};
