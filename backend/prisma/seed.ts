import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const client = new PrismaClient();

async function seed(prisma: import('@prisma/client').Prisma.TransactionClient) {
  if (process.env.NODE_ENV === 'production' || process.env.SHG_DEMO_SEED !== 'true') {
    throw new Error('Set SHG_DEMO_SEED=true for an empty local demonstration database.');
  }
  if (await prisma.user.count() || await prisma.group.count() || await prisma.setting.count() || await prisma.auditLog.count()) {
    throw new Error('Demonstration seeding requires an empty database.');
  }

  console.log('Seeding Admin User...');
  const passwordHash = await bcrypt.hash('admin123', 10);
  await prisma.user.create({
    data: {
      name: 'Demo SHG Coordinator',
      email: 'admin@womenshg.org',
      passwordHash,
      role: 'ADMIN',
    },
  });

  console.log('Seeding NGO Settings...');
  await prisma.setting.create({
    data: {
      id: 'global-settings',
      ngoName: 'Christ Women Empowerment Initiative & Community SHG Network',
      address: 'Example NGO Office, Bengaluru',
      phone: '0000000000',
      email: 'admin@womenshg.org',
      defaultInterestRate: 1.0,
      maxLoanAmount: 5_000_000,
    },
  });

  console.log('Seeding Groups...');
  const shakti = await prisma.group.create({
    data: {
      groupCode: 'SHG-001',
      name: 'Shakti',
      formationDate: new Date('2024-01-15'),
      monthlyContribution: 100_000,
      bankReference: 'SBI-XXXX-8921',
      description: 'First women empowerment self-help unit focusing on tailoring and micro-enterprise.',
      status: 'Active',
    },
  });

  const jyothi = await prisma.group.create({
    data: {
      groupCode: 'SHG-002',
      name: 'Jyothi',
      formationDate: new Date('2024-03-10'),
      monthlyContribution: 100_000,
      bankReference: 'CAN-XXXX-3419',
      description: 'Focused on vegetable vending, dairy micro-farming, and cottage food goods.',
      status: 'Active',
    },
  });

  const sneha = await prisma.group.create({
    data: {
      groupCode: 'SHG-003',
      name: 'Sneha',
      formationDate: new Date('2024-06-20'),
      monthlyContribution: 80_000,
      bankReference: 'BOB-XXXX-7104',
      description: 'Focused on domestic artisans, handicrafts, and small household provisions.',
      status: 'Active',
    },
  });

  console.log('Seeding Members...');
  const shaktiNames = [
    { name: 'Anitha Joseph', phone: '0000000000', address: 'Example address 1' },
    { name: 'Lakshmi Devi', phone: '0000000000', address: 'Example address 2' },
    { name: 'Mary Thomas', phone: '0000000000', address: 'Example address 3' },
    { name: 'Rekha S', phone: '0000000000', address: 'Example address 4' },
    { name: 'Sunitha Paul', phone: '0000000000', address: 'Example address 5' },
    { name: 'Asha Mathew', phone: '0000000000', address: 'Example address 6' },
    { name: 'Geetha Raj', phone: '0000000000', address: 'Example address 7' },
    { name: 'Priya Kumar', phone: '0000000000', address: 'Example address 8' },
    { name: 'Latha Nair', phone: '0000000000', address: 'Example address 9' },
    { name: 'Meena Das', phone: '0000000000', address: 'Example address 10' },
  ];

  const jyothiNames = [
    { name: 'Kavitha Reddy', phone: '0000000000', address: 'Example address 11' },
    { name: 'Fatima Bi', phone: '0000000000', address: 'Example address 12' },
    { name: 'Shanthi Murthy', phone: '0000000000', address: 'Example address 13' },
    { name: 'Radhika Shenoy', phone: '0000000000', address: 'Example address 14' },
    { name: 'Padmavathi R', phone: '0000000000', address: 'Example address 15' },
    { name: 'Suma Gowda', phone: '0000000000', address: 'Example address 16' },
    { name: 'Deepa Chandran', phone: '0000000000', address: 'Example address 17' },
    { name: 'Vimala Bai', phone: '0000000000', address: 'Example address 18' },
    { name: 'Renuka Prasad', phone: '0000000000', address: 'Example address 19' },
    { name: 'Poornima K', phone: '0000000000', address: 'Example address 20' },
  ];

  const snehaNames = [
    { name: "Preethi D'Souza", phone: '0000000000', address: 'Example address 21' },
    { name: 'Sarojamma B', phone: '0000000000', address: 'Example address 22' },
    { name: 'Manjula Patil', phone: '0000000000', address: 'Example address 23' },
    { name: 'Bhavani Shankar', phone: '0000000000', address: 'Example address 24' },
    { name: 'Usha Rani', phone: '0000000000', address: 'Example address 25' },
    { name: 'Sudha Murugan', phone: '0000000000', address: 'Example address 26' },
    { name: 'Pushpa Bai', phone: '0000000000', address: 'Example address 27' },
    { name: 'Jayashree Rao', phone: '0000000000', address: 'Example address 28' },
    { name: 'Nalini Swamy', phone: '0000000000', address: 'Example address 29' },
    { name: 'Chitra Selvam', phone: '0000000000', address: 'Example address 30' },
  ];

  const shaktiMembers = [];
  for (let i = 0; i < shaktiNames.length; i++) {
    const m = await prisma.member.create({
      data: {
        memberCode: `MEM-SHK-${String(i + 1).padStart(3, '0')}`,
        groupId: shakti.id,
        name: shaktiNames[i].name,
        phone: shaktiNames[i].phone,
        address: shaktiNames[i].address,
        joinDate: new Date('2024-01-20'),
        monthlyContribution: 100_000,
        status: 'Active',
      },
    });
    shaktiMembers.push(m);
  }

  const jyothiMembers = [];
  for (let i = 0; i < jyothiNames.length; i++) {
    const m = await prisma.member.create({
      data: {
        memberCode: `MEM-JYO-${String(i + 1).padStart(3, '0')}`,
        groupId: jyothi.id,
        name: jyothiNames[i].name,
        phone: jyothiNames[i].phone,
        address: jyothiNames[i].address,
        joinDate: new Date('2024-03-15'),
        monthlyContribution: 100_000,
        status: 'Active',
      },
    });
    jyothiMembers.push(m);
  }

  const snehaMembers = [];
  for (let i = 0; i < snehaNames.length; i++) {
    const m = await prisma.member.create({
      data: {
        memberCode: `MEM-SNE-${String(i + 1).padStart(3, '0')}`,
        groupId: sneha.id,
        name: snehaNames[i].name,
        phone: snehaNames[i].phone,
        address: snehaNames[i].address,
        joinDate: new Date('2024-06-25'),
        monthlyContribution: 80_000,
        status: 'Active',
      },
    });
    snehaMembers.push(m);
  }

  const demoMember = shaktiMembers[0];
  await prisma.user.create({ data: {
    name: demoMember.name, memberId: demoMember.id, email: 'member@example.test', role: 'MEMBER',
    passwordHash: await bcrypt.hash('member-demo-2026', 10),
  } });

  console.log('Seeding Monthly Savings & Transactions for 6 months...');
  // Months: March (3), April (4), May (5), June (6), July (7), August (8) of 2026
  const months = [3, 4, 5, 6, 7, 8];
  const allMembers = [
    ...shaktiMembers.map((m) => ({ ...m, groupName: 'Shakti', contribution: 1000 })),
    ...jyothiMembers.map((m) => ({ ...m, groupName: 'Jyothi', contribution: 1000 })),
    ...snehaMembers.map((m) => ({ ...m, groupName: 'Sneha', contribution: 800 })),
  ];

  let txCounter = 1000;

  for (const month of months) {
    for (const mem of allMembers) {
      // In August (current month), let 2-3 members be pending for realistic demonstration
      if (month === 8 && (mem.name === 'Reena' || mem.name === 'Meena Das' || mem.name === 'Chitra Selvam')) {
        continue; // pending contribution
      }

      const paymentDate = new Date(2026, month - 1, Math.min(5 + (mem.name.length % 10), 25));
      const saving = await prisma.savings.create({
        data: {
          memberId: mem.id,
          groupId: mem.groupId,
          month,
          year: 2026,
          amount: mem.contribution * 100,
          paymentDate,
          status: 'Paid',
        },
      });

      txCounter++;
      await prisma.transaction.create({
        data: {
          transactionCode: `TXN-${txCounter}`,
          memberId: mem.id,
          groupId: mem.groupId,
          type: 'Savings',
          amount: mem.contribution * 100,
          referenceId: saving.id,
          date: paymentDate,
          status: 'Completed',
        },
      });
    }
  }

  console.log('Seeding Loans & Repayments...');
  let loanCounter = 100;
  let repCounter = 100;

  // Helper to create loan, repayments, and matching transactions
  async function createLoanWithLedger(opts: {
    member: any;
    principal: number;
    interestRate?: number;
    purpose: string;
    duration: number;
    loanDate: Date;
    repayments: Array<{ amount: number; date: Date }>;
  }) {
    loanCounter++;
    const interestRate = opts.interestRate ?? 1.0;
    const principalAmount = opts.principal * 100;
    const interestAmount = Math.round(principalAmount * interestRate / 100);
    const totalPayable = principalAmount + interestAmount;
    const amountRepaid = opts.repayments.reduce((acc, r) => acc + r.amount * 100, 0);
    const outstandingAmount = Math.max(0, totalPayable - amountRepaid);

    let status = 'Active';
    if (outstandingAmount === 0) {
      status = 'Fully Paid';
    } else if (amountRepaid > 0) {
      status = 'Partially Paid';
    }

    const loan = await prisma.loan.create({
      data: {
        loanCode: `LN-${loanCounter}`,
        memberId: opts.member.id,
        groupId: opts.member.groupId,
        principalAmount,
        interestRate,
        interestAmount,
        totalPayable,
        amountRepaid,
        outstandingAmount,
        loanDate: opts.loanDate,
        purpose: opts.purpose,
        repaymentDuration: opts.duration,
        status,
      },
    });

    // Loan Disbursement Transaction
    txCounter++;
    await prisma.transaction.create({
      data: {
        transactionCode: `TXN-${txCounter}`,
        memberId: opts.member.id,
        groupId: opts.member.groupId,
        type: 'Loan Disbursement',
        amount: principalAmount,
        referenceId: loan.id,
        date: opts.loanDate,
        status: 'Completed',
      },
    });

    // Record Repayments
    for (const rep of opts.repayments) {
      repCounter++;
      const repRecord = await prisma.repayment.create({
        data: {
          repaymentCode: `REP-${repCounter}`,
          loanId: loan.id,
          memberId: opts.member.id,
          groupId: opts.member.groupId,
          amount: rep.amount * 100,
          paymentDate: rep.date,
        },
      });

      txCounter++;
      await prisma.transaction.create({
        data: {
          transactionCode: `TXN-${txCounter}`,
          memberId: opts.member.id,
          groupId: opts.member.groupId,
          type: 'Loan Repayment',
          amount: rep.amount * 100,
          referenceId: repRecord.id,
          date: rep.date,
          status: 'Completed',
        },
      });
    }

    return loan;
  }

  // 1. Shakti: Lakshmi Devi - Active loan for Tailoring Machine
  await createLoanWithLedger({
    member: shaktiMembers[1],
    principal: 15000,
    purpose: 'Industrial Sewing Machine & Tailoring Fabric Stock',
    duration: 6,
    loanDate: new Date('2026-06-10'),
    repayments: [
      { amount: 2500, date: new Date('2026-07-10') },
      { amount: 2500, date: new Date('2026-08-10') },
    ],
  });

  // 2. Shakti: Mary Thomas - Partially paid loan for Child Education
  await createLoanWithLedger({
    member: shaktiMembers[2],
    principal: 10000,
    purpose: 'Pre-University College Admission and Books',
    duration: 4,
    loanDate: new Date('2026-05-15'),
    repayments: [
      { amount: 3000, date: new Date('2026-06-15') },
      { amount: 3000, date: new Date('2026-07-15') },
    ],
  });

  // 3. Shakti: Sunitha Paul - Fully paid loan
  await createLoanWithLedger({
    member: shaktiMembers[4],
    principal: 8000,
    purpose: 'Emergency Household Roofing Repairs',
    duration: 3,
    loanDate: new Date('2026-03-01'),
    repayments: [
      { amount: 2700, date: new Date('2026-04-01') },
      { amount: 2700, date: new Date('2026-05-01') },
      { amount: 2680, date: new Date('2026-06-01') },
    ],
  });

  // 4. Jyothi: Kavitha Reddy - Active loan
  await createLoanWithLedger({
    member: jyothiMembers[0],
    principal: 20000,
    purpose: 'Vegetable Wholesale Procurement & Mobile Pushcart',
    duration: 8,
    loanDate: new Date('2026-07-05'),
    repayments: [{ amount: 3000, date: new Date('2026-08-05') }],
  });

  // 5. Jyothi: Fatima Bi - Partially paid loan
  await createLoanWithLedger({
    member: jyothiMembers[1],
    principal: 12000,
    purpose: 'Bangle, Ribbon & Fancy Store Stock Expansion',
    duration: 6,
    loanDate: new Date('2026-05-20'),
    repayments: [
      { amount: 2500, date: new Date('2026-06-20') },
      { amount: 2500, date: new Date('2026-07-20') },
    ],
  });

  // 6. Jyothi: Shanthi Murthy - Fully paid loan
  await createLoanWithLedger({
    member: jyothiMembers[2],
    principal: 6000,
    purpose: 'Flour Mill Grain Inventory & Plastic Containers',
    duration: 2,
    loanDate: new Date('2026-04-10'),
    repayments: [
      { amount: 3030, date: new Date('2026-05-10') },
      { amount: 3030, date: new Date('2026-06-10') },
    ],
  });

  // 7. Sneha: Preethi D'Souza - Active loan
  await createLoanWithLedger({
    member: snehaMembers[0],
    principal: 10000,
    purpose: 'Bamboo Basket Crafting & Wire Bags Raw Material',
    duration: 5,
    loanDate: new Date('2026-07-15'),
    repayments: [{ amount: 2000, date: new Date('2026-08-15') }],
  });

  // 8. Sneha: Sarojamma B - Active loan
  await createLoanWithLedger({
    member: snehaMembers[1],
    principal: 14000,
    purpose: 'Dairy Cow Fodder and Milk Can Supplies',
    duration: 6,
    loanDate: new Date('2026-06-25'),
    repayments: [
      { amount: 2500, date: new Date('2026-07-25') },
      { amount: 2500, date: new Date('2026-08-25') },
    ],
  });

  console.log('Seeding completed successfully!');
}

client.$transaction(seed, { timeout: 30000 })
  .catch((e) => {
    console.error('Seed error:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.$disconnect();
  });
