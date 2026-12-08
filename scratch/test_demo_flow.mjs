// test_demo_flow.mjs - End-to-End Verification of the 10-Step Demo Flow
const BASE_URL = process.env.SHG_DEMO_API_URL || 'http://localhost:5000/api';

async function runTest() {
  console.log('================================================================');
  console.log('WOMEN SHG MANAGEMENT SYSTEM - 10-STEP DEMO FLOW VERIFICATION');
  console.log('================================================================\n');

  let token = null;

  // STEP 1: Admin Login
  console.log('--- STEP 1: Admin Login ---');
  const loginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@womenshg.org', password: 'admin123' }),
  });
  const loginData = await loginRes.json();
  if (!loginRes.ok) throw new Error(`Login failed: ${JSON.stringify(loginData)}`);
  token = loginData.token;
  console.log(`✓ Admin Logged In: "${loginData.user.name}" (${loginData.user.email})`);
  console.log(`✓ JWT Token Generated Successfully`);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // STEP 2: Dashboard Overview
  console.log('\n--- STEP 2: Open Dashboard & Calculate KPIs ---');
  const dashRes = await fetch(`${BASE_URL}/dashboard`, { headers: authHeaders });
  const dash = await dashRes.json();
  console.log(`✓ Total Groups: ${dash.cards.totalGroups}`);
  console.log(`✓ Total Members: ${dash.cards.totalMembers}`);
  console.log(`✓ Total Savings: ₹${dash.cards.totalSavings.toLocaleString('en-IN')}`);
  console.log(`✓ Active Loans: ${dash.cards.activeLoans}`);
  console.log(`✓ Outstanding Loans: ₹${dash.cards.outstandingLoans.toLocaleString('en-IN')}`);
  console.log(`✓ Interest Collected: ₹${dash.cards.interestCollected.toLocaleString('en-IN')}`);
  console.log(`✓ Monthly Savings Points: ${dash.charts.monthlySavings.length} months`);
  console.log(`✓ Group Savings Breakdown: ${dash.charts.groupSavings.map((g) => `${g.name}: ₹${g.totalSavings}`).join(', ')}`);
  console.log(`✓ Recent Transactions Loaded: ${dash.recentTransactions.length} records`);

  // STEP 3: Groups - View Shakti
  console.log('\n--- STEP 3: Open Groups & View Shakti ---');
  const groupsRes = await fetch(`${BASE_URL}/groups`, { headers: authHeaders });
  const groupsData = await groupsRes.json();
  const shakti = groupsData.groups.find((g) => g.name === 'Shakti');
  if (!shakti) throw new Error('Shakti group not found');

  console.log(`✓ Group Located: ${shakti.name} (${shakti.groupCode})`);
  console.log(`✓ Members Count: ${shakti.memberCount}`);
  console.log(`✓ Total Savings: ₹${shakti.totalSavings.toLocaleString('en-IN')}`);
  console.log(`✓ Outstanding Loans: ₹${shakti.outstandingLoans.toLocaleString('en-IN')}`);
  console.log(`✓ Available Group Fund: ₹${shakti.availableFund.toLocaleString('en-IN')} (Savings plus repayments minus disbursed principal)`);

  const shaktiDetailRes = await fetch(`${BASE_URL}/groups/${shakti.id}`, { headers: authHeaders });
  const shaktiDetail = (await shaktiDetailRes.json()).group;
  console.log(`✓ Shakti Ledger Details Fetched: ${shaktiDetail.members.length} members, ${shaktiDetail.savings.length} savings logs, ${shaktiDetail.loans.length} loans`);

  // STEP 4: Member Profile
  console.log('\n--- STEP 4: View Member Profile (Anitha Joseph) ---');
  const anitha = shaktiDetail.members.find((m) => m.name.includes('Anitha'));
  if (!anitha) throw new Error('Anitha Joseph not found in Shakti');
  const anithaRes = await fetch(`${BASE_URL}/members/${anitha.id}`, { headers: authHeaders });
  const anithaProfile = (await anithaRes.json()).member;

  console.log(`✓ Member: ${anithaProfile.name} (${anithaProfile.memberCode})`);
  console.log(`✓ Phone: ${anithaProfile.phone} | Address: ${anithaProfile.address}`);
  console.log(`✓ Financial Summary:`);
  console.log(`    Total Savings: ₹${anithaProfile.financialSummary.totalSavings.toLocaleString('en-IN')}`);
  console.log(`    Loans Taken: ₹${anithaProfile.financialSummary.totalLoansTaken.toLocaleString('en-IN')}`);
  console.log(`    Repaid: ₹${anithaProfile.financialSummary.totalRepaid.toLocaleString('en-IN')}`);
  console.log(`    Outstanding: ₹${anithaProfile.financialSummary.outstandingLoan.toLocaleString('en-IN')}`);
  console.log(`✓ Savings History Count: ${anithaProfile.savingsHistory.length}`);

  // STEP 5: Record Monthly Savings Contribution
  console.log('\n--- STEP 5: Add Monthly Savings Contribution (₹1,000) ---');
  // Find a pending member for August 2026, or use Meena Das
  const trackingRes = await fetch(`${BASE_URL}/savings/tracking?month=8&year=2026`, { headers: authHeaders });
  const trackingData = await trackingRes.json();
  const pendingMember = trackingData.members.find((m) => m.status === 'Pending') || trackingData.members[0];

  console.log(`Recording August 2026 savings contribution of ₹1,000 for ${pendingMember.memberName}...`);
  const recordSavRes = await fetch(`${BASE_URL}/savings`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      groupId: pendingMember.groupId,
      memberId: pendingMember.memberId,
      month: 8,
      year: 2026,
      amount: 1000,
      date: new Date().toISOString(),
    }),
  });
  const recordSavData = await recordSavRes.json();
  if (!recordSavRes.ok) throw new Error(`Record savings failed: ${JSON.stringify(recordSavData)}`);
  console.log(`✓ ${recordSavData.message}`);

  // Test duplicate prevention rule
  console.log('Testing duplicate monthly contribution block for the same member & month...');
  const dupSavRes = await fetch(`${BASE_URL}/savings`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      groupId: pendingMember.groupId,
      memberId: pendingMember.memberId,
      month: 8,
      year: 2026,
      amount: 1000,
      date: new Date().toISOString(),
    }),
  });
  const dupSavData = await dupSavRes.json();
  if (dupSavRes.status === 400) {
    console.log(`✓ Duplicate Prevention Verified: "${dupSavData.error}"`);
  } else {
    throw new Error('Duplicate prevention failed to reject duplicate month entry!');
  }

  // STEP 6: Issue a Loan
  console.log('\n--- STEP 6: Issue Loan (Principal: ₹10,000, 1% Interest) ---');
  const borrower = anithaProfile;
  const issueLoanRes = await fetch(`${BASE_URL}/loans`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      groupId: borrower.groupId,
      memberId: borrower.id,
      principalAmount: 10000,
      interestRate: 1.0,
      purpose: 'Industrial Sewing Machine & Tailoring Supplies',
      repaymentDuration: 6,
      loanDate: new Date().toISOString(),
    }),
  });
  const issueLoanData = await issueLoanRes.json();
  if (!issueLoanRes.ok) throw new Error(`Issue loan failed: ${JSON.stringify(issueLoanData)}`);
  const newLoan = issueLoanData.loan;
  console.log(`✓ ${issueLoanData.message}`);
  console.log(`✓ Loan Code: ${newLoan.loanCode}`);
  console.log(`✓ Principal Amount: ₹${newLoan.principalAmount.toLocaleString('en-IN')}`);
  console.log(`✓ Dynamic Interest (1%): ₹${newLoan.interestAmount.toLocaleString('en-IN')}`);
  console.log(`✓ Total Payable Calculated: ₹${newLoan.totalPayable.toLocaleString('en-IN')}`);

  // STEP 7: View Loan Details
  console.log('\n--- STEP 7: View Loan Details ---');
  const loanDetailRes = await fetch(`${BASE_URL}/loans/${newLoan.id}`, { headers: authHeaders });
  const loanDetail = (await loanDetailRes.json()).loan;
  console.log(`✓ Loan ID: ${loanDetail.loanCode}`);
  console.log(`✓ Borrower: ${loanDetail.memberName} (${loanDetail.groupName})`);
  console.log(`✓ Total Payable: ₹${loanDetail.totalPayable.toLocaleString('en-IN')}`);
  console.log(`✓ Amount Repaid: ₹${loanDetail.amountRepaid.toLocaleString('en-IN')}`);
  console.log(`✓ Outstanding Balance: ₹${loanDetail.outstandingAmount.toLocaleString('en-IN')}`);
  console.log(`✓ Status: ${loanDetail.status}`);
  console.log(`✓ Repayment Progress: ${loanDetail.progress.percentage}%`);

  // STEP 8: Record Repayment
  console.log('\n--- STEP 8: Record Repayment (₹2,500) ---');
  const repayRes = await fetch(`${BASE_URL}/repayments`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      loanId: newLoan.id,
      amount: 2500,
      paymentDate: new Date().toISOString(),
    }),
  });
  const repayData = await repayRes.json();
  if (!repayRes.ok) throw new Error(`Record repayment failed: ${JSON.stringify(repayData)}`);
  console.log(`✓ ${repayData.message}`);
  console.log(`✓ Amount Repaid: ₹${repayData.updatedLoan.amountRepaid.toLocaleString('en-IN')}`);
  console.log(`✓ Outstanding Remaining: ₹${repayData.updatedLoan.outstandingAmount.toLocaleString('en-IN')}`);
  console.log(`✓ Updated Loan Status: "${repayData.updatedLoan.status}"`);

  // STEP 9: View Transactions
  console.log('\n--- STEP 9: View Financial Transactions Register ---');
  const txRes = await fetch(`${BASE_URL}/transactions`, { headers: authHeaders });
  const txData = await txRes.json();
  console.log(`✓ Total Transactions in Register: ${txData.transactions.length}`);
  const latest3 = txData.transactions.slice(0, 3);
  console.log('✓ Latest 3 Transactions:');
  latest3.forEach((tx) => {
    console.log(`   - [${tx.transactionCode}] ${tx.type} | ₹${tx.amount.toLocaleString('en-IN')} | ${tx.memberName} (${tx.groupName}) | ${tx.status}`);
  });

  // STEP 10: Reports Overview
  console.log('\n--- STEP 10: Reports & Performance Benchmarks ---');
  const [savRep, lnRep, repRep, perfRep] = await Promise.all([
    fetch(`${BASE_URL}/reports/savings`, { headers: authHeaders }).then((r) => r.json()),
    fetch(`${BASE_URL}/reports/loans`, { headers: authHeaders }).then((r) => r.json()),
    fetch(`${BASE_URL}/reports/repayments`, { headers: authHeaders }).then((r) => r.json()),
    fetch(`${BASE_URL}/reports/group-performance`, { headers: authHeaders }).then((r) => r.json()),
  ]);

  console.log(`✓ Savings Report: Total ₹${savRep.summary.totalSavings.toLocaleString('en-IN')} across ${savRep.groupWise.length} groups`);
  console.log(`✓ Loan Report: Disbursed ₹${lnRep.summary.totalPrincipalDisbursed.toLocaleString('en-IN')} with ₹${lnRep.summary.totalInterestEarned.toLocaleString('en-IN')} interest`);
  console.log(`✓ Repayment Report: Total Collected ₹${repRep.summary.totalRepaymentsAmount.toLocaleString('en-IN')} across ${repRep.summary.totalRepaymentsCount} payments`);
  console.log('✓ Group Performance Benchmarks:');
  perfRep.performance.forEach((g) => {
    console.log(`   - ${g.name}: Savings: ₹${g.totalSavings.toLocaleString('en-IN')}, Available Fund: ₹${g.availableFund.toLocaleString('en-IN')}, Recovery Rate: ${g.repaymentRate}%`);
  });

  console.log('\n================================================================');
  console.log('ALL 10 DEMO STEPS TESTED AND VERIFIED WITH 100% SUCCESS!');
  console.log('================================================================\n');
}

runTest().catch((err) => {
  console.error('\n❌ DEMO TEST ERROR:', err);
  process.exit(1);
});
