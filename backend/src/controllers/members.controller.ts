import { Request, Response } from 'express';
import { rupees, toPaise } from '../money.js';
import { HttpError } from '../http.js';
import { prisma } from '../prisma.js';

export const getAllMembers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { search, groupId, status } = req.query;

    const whereClause: any = {};

    if (groupId && typeof groupId === 'string' && groupId !== 'all') {
      whereClause.groupId = groupId;
    }

    if (status && typeof status === 'string' && status !== 'all') {
      whereClause.status = status;
    }

    if (search && typeof search === 'string') {
      const q = search.trim();
      whereClause.OR = [
        { name: { contains: q } },
        { memberCode: { contains: q } },
        { phone: { contains: q } },
      ];
    }

    const members = await prisma.member.findMany({
      where: whereClause,
      orderBy: { name: 'asc' },
      include: {
        group: {
          select: { id: true, name: true, groupCode: true },
        },
        savings: {
          select: { amount: true },
        },
        loans: {
          select: {
            id: true,
            status: true,
            outstandingAmount: true,
            totalPayable: true,
          },
        },
      },
    });

    const enrichedMembers = members.map((m) => {
      const totalSavings = m.savings.reduce((acc, s) => acc + s.amount, 0);
      const activeLoan = m.loans.find((l) => l.status === 'Active' || l.status === 'Partially Paid');
      const totalOutstanding = m.loans
        .filter((l) => l.status === 'Active' || l.status === 'Partially Paid')
        .reduce((acc, l) => acc + l.outstandingAmount, 0);

      return {
        id: m.id,
        memberCode: m.memberCode,
        name: m.name,
        group: m.group.name,
        groupId: m.group.id,
        groupCode: m.group.groupCode,
        phone: m.phone,
        address: m.address,
        joinDate: m.joinDate,
        monthlyContribution: rupees(m.monthlyContribution),
        totalSavings: rupees(totalSavings),
        activeLoan: activeLoan ? 'Yes' : 'No',
        outstanding: rupees(totalOutstanding),
        status: m.status,
      };
    });

    res.json({ members: enrichedMembers });
  } catch (error: any) {
    console.error('Get members error:', error);
    res.status(500).json({ error: 'Failed to retrieve members' });
  }
};

export const getMemberById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        group: true,
        savings: {
          orderBy: { paymentDate: 'desc' },
        },
        loans: {
          orderBy: { loanDate: 'desc' },
          include: {
            repayments: {
              orderBy: { paymentDate: 'desc' },
            },
          },
        },
        repayments: {
          orderBy: { paymentDate: 'desc' },
          include: {
            loan: {
              select: { loanCode: true, outstandingAmount: true },
            },
          },
        },
      },
    });

    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const totalSavings = member.savings.reduce((acc, s) => acc + s.amount, 0);
    const totalLoansTaken = member.loans.reduce((acc, l) => acc + l.principalAmount, 0);
    const totalRepaid = member.repayments.reduce((acc, r) => acc + r.amount, 0);
    const outstandingLoan = member.loans
      .filter((l) => l.status === 'Active' || l.status === 'Partially Paid')
      .reduce((acc, l) => acc + l.outstandingAmount, 0);
    const totalInterestPaid = member.loans.reduce((acc, l) => acc + l.interestAmount, 0);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    res.json({
      member: {
        id: member.id,
        memberCode: member.memberCode,
        name: member.name,
        group: member.group.name,
        groupId: member.group.id,
        groupCode: member.group.groupCode,
        phone: member.phone,
        address: member.address,
        joinDate: member.joinDate,
        monthlyContribution: rupees(member.monthlyContribution),
        status: member.status,
        financialSummary: {
          totalSavings: rupees(totalSavings),
          totalLoansTaken: rupees(totalLoansTaken),
          totalRepaid: rupees(totalRepaid),
          outstandingLoan: rupees(outstandingLoan),
          interestPaid: rupees(totalInterestPaid),
        },
        savingsHistory: member.savings.map((s) => ({
          id: s.id,
          date: s.paymentDate,
          month: `${monthNames[s.month - 1]} ${s.year}`,
          amount: rupees(s.amount),
          status: s.status,
        })),
        loanHistory: member.loans.map((l) => ({
          id: l.id,
          loanCode: l.loanCode,
          amount: rupees(l.principalAmount),
          interest: rupees(l.interestAmount),
          interestRate: l.interestRate,
          totalPayable: rupees(l.totalPayable),
          amountRepaid: rupees(l.amountRepaid),
          outstanding: rupees(l.outstandingAmount),
          loanDate: l.loanDate,
          purpose: l.purpose,
          status: l.status,
        })),
        repaymentHistory: member.repayments.map((r) => ({
          id: r.id,
          repaymentCode: r.repaymentCode,
          date: r.paymentDate,
          loanId: r.loanId,
          loanCode: r.loan.loanCode,
          amount: rupees(r.amount),
          remainingBalance: rupees(r.loan.outstandingAmount),
        })),
      },
    });
  } catch (error: any) {
    console.error('Get member by id error:', error);
    res.status(500).json({ error: 'Failed to retrieve member details' });
  }
};

export const createMember = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, phone, address, groupId, joinDate, monthlyContribution, status } = req.body;

    if (!name || !groupId || !phone) {
      res.status(400).json({ error: 'Name, phone number, and group assignment are required.' });
      return;
    }

    const group = await prisma.group.findUnique({ where: { id: groupId } });
    if (!group) {
      res.status(404).json({ error: 'Selected self-help group does not exist.' });
      return;
    }

    // Generate unique member code like MEM-SHK-011 or MEM-JYO-011
    const groupPrefix = group.groupCode.replace('SHG-', '').slice(0, 3) || 'MEM';
    const count = await prisma.member.count({ where: { groupId } });
    const memberCode = `MEM-${groupPrefix}-${String(count + 1).padStart(3, '0')}`;

    const member = await prisma.member.create({
      data: {
        memberCode,
        groupId,
        name: name.trim(),
        phone: phone.trim(),
        address: address ? address.trim() : 'Bengaluru',
        joinDate: joinDate ? new Date(joinDate) : new Date(),
        monthlyContribution: monthlyContribution ? toPaise(monthlyContribution) : group.monthlyContribution,
        status: status || 'Active',
      },
      include: {
        group: { select: { id: true, name: true, groupCode: true } },
      },
    });

    res.status(201).json({ message: 'Member enrolled successfully', member: { ...member, monthlyContribution: rupees(member.monthlyContribution) } });
  } catch (error: any) {
    if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
    console.error('Create member error:', error);
    res.status(500).json({ error: 'Failed to create member record' });
  }
};

export const updateMember = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, phone, address, groupId, monthlyContribution, status } = req.body;

    const existing = await prisma.member.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const updated = await prisma.member.update({
      where: { id },
      data: {
        name: name !== undefined ? name.trim() : existing.name,
        phone: phone !== undefined ? phone.trim() : existing.phone,
        address: address !== undefined ? address.trim() : existing.address,
        groupId: groupId !== undefined ? groupId : existing.groupId,
        monthlyContribution: monthlyContribution !== undefined ? toPaise(monthlyContribution) : existing.monthlyContribution,
        status: status !== undefined ? status : existing.status,
      },
      include: {
        group: { select: { id: true, name: true, groupCode: true } },
      },
    });

    res.json({ message: 'Member updated successfully', member: { ...updated, monthlyContribution: rupees(updated.monthlyContribution) } });
  } catch (error: any) {
    if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
    console.error('Update member error:', error);
    res.status(500).json({ error: 'Failed to update member' });
  }
};

export const deleteMember = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const existing = await prisma.member.findUnique({
      where: { id },
      include: {
        loans: {
          where: { status: { in: ['Active', 'Partially Paid'] } },
        },
      },
    });

    if (!existing) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    if (existing.loans.length > 0) {
      res.status(400).json({
        error: 'Cannot deactivate or remove member with outstanding active loans. Loan balance must be cleared first.',
      });
      return;
    }

    await prisma.member.update({
      where: { id },
      data: { status: 'Inactive' },
    });

    res.json({ message: 'Member status updated to Inactive' });
  } catch (error: any) {
    console.error('Delete member error:', error);
    res.status(500).json({ error: 'Failed to delete member' });
  }
};
