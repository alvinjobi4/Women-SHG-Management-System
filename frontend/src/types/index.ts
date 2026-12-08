export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt?: string;
}

export interface Group {
  id: string;
  groupCode: string;
  name: string;
  formationDate: string;
  monthlyContribution: number;
  bankReference: string;
  description?: string;
  status: string;
  createdAt: string;
  memberCount?: number;
  totalMembers?: number;
  totalSavings?: number;
  activeLoans?: number;
  totalLoansIssued?: number;
  outstandingLoans?: number;
  availableFund?: number;
}

export interface GroupDetails extends Group {
  summary: {
    memberCount: number;
    totalSavings: number;
    totalLoansAmount: number;
    activeLoansCount: number;
    outstandingLoans: number;
    interestCollected: number;
    availableFund: number;
  };
  members: Array<{
    id: string;
    memberCode: string;
    name: string;
    phone: string;
    address: string;
    joinDate: string;
    monthlyContribution: number;
    status: string;
    totalSavings: number;
    hasActiveLoan: boolean;
    activeLoanOutstanding: number;
  }>;
  savings: Array<{
    id: string;
    month: number;
    year: number;
    amount: number;
    paymentDate: string;
    status: string;
    memberName: string;
    memberCode: string;
  }>;
  loans: Array<{
    id: string;
    loanCode: string;
    memberName: string;
    memberCode: string;
    principalAmount: number;
    interestRate: number;
    interestAmount: number;
    totalPayable: number;
    amountRepaid: number;
    outstandingAmount: number;
    loanDate: string;
    purpose: string;
    status: string;
  }>;
  transactions: Array<{
    id: string;
    transactionCode: string;
    date: string;
    memberName: string;
    memberCode: string | null;
    type: string;
    amount: number;
    status: string;
  }>;
}

export interface Member {
  id: string;
  memberCode: string;
  name: string;
  group: string;
  groupId: string;
  groupCode: string;
  phone: string;
  address: string;
  joinDate: string;
  monthlyContribution: number;
  totalSavings: number;
  activeLoan: string;
  outstanding: number;
  status: string;
}

export interface MemberDetails {
  id: string;
  memberCode: string;
  name: string;
  group: string;
  groupId: string;
  groupCode: string;
  phone: string;
  address: string;
  joinDate: string;
  monthlyContribution: number;
  status: string;
  financialSummary: {
    totalSavings: number;
    totalLoansTaken: number;
    totalRepaid: number;
    outstandingLoan: number;
    interestPaid: number;
  };
  savingsHistory: Array<{
    id: string;
    date: string;
    month: string;
    amount: number;
    status: string;
  }>;
  loanHistory: Array<{
    id: string;
    loanCode: string;
    amount: number;
    interest: number;
    interestRate: number;
    totalPayable: number;
    amountRepaid: number;
    outstanding: number;
    loanDate: string;
    purpose: string;
    status: string;
  }>;
  repaymentHistory: Array<{
    id: string;
    repaymentCode: string;
    date: string;
    loanId: string;
    loanCode: string;
    amount: number;
    remainingBalance: number;
  }>;
}

export interface SavingsItem {
  id: string;
  date: string;
  memberName: string;
  memberCode: string;
  memberId: string;
  groupName: string;
  groupCode: string;
  groupId: string;
  month: string;
  monthNumber: number;
  year: number;
  amount: number;
  status: string;
}

export interface MonthlyTrackingMember {
  memberId: string;
  memberCode: string;
  memberName: string;
  groupId: string;
  groupName: string;
  groupCode: string;
  expectedAmount: number;
  paidAmount: number;
  paymentDate: string | null;
  status: 'Paid' | 'Pending';
  savingsId: string | null;
}

export interface LoanItem {
  id: string;
  loanCode: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  groupId: string;
  groupName: string;
  groupCode: string;
  principalAmount: number;
  interestRate: number;
  interestAmount: number;
  totalPayable: number;
  amountRepaid: number;
  outstandingAmount: number;
  loanDate: string;
  purpose: string;
  repaymentDuration: number;
  status: string;
  repaymentCount?: number;
}

export interface RepaymentItem {
  id: string;
  repaymentCode: string;
  loanId: string;
  loanCode: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  groupId: string;
  groupName: string;
  groupCode: string;
  paymentDate: string;
  amount: number;
  remainingBalance: number;
  status: string;
}

export interface TransactionItem {
  id: string;
  transactionCode: string;
  date: string;
  memberName: string;
  memberCode: string | null;
  memberId: string | null;
  groupName: string;
  groupCode: string;
  groupId: string;
  type: string;
  amount: number;
  referenceId: string | null;
  status: string;
}

export interface DashboardData {
  cards: {
    totalGroups: number;
    totalMembers: number;
    totalSavings: number;
    activeLoans: number;
    outstandingLoans: number;
    interestCollected: number;
    totalRepayments: number;
  };
  charts: {
    monthlySavings: Array<{ month: string; shortMonth: string; amount: number }>;
    loansVsRepayments: Array<{ month: string; loansIssued: number; repaymentsReceived: number }>;
    groupSavings: Array<{ groupId: string; groupCode: string; name: string; totalSavings: number; membersCount: number }>;
  };
  recentTransactions: Array<{
    id: string;
    transactionCode: string;
    date: string;
    member: string;
    memberCode: string | null;
    group: string;
    groupCode: string;
    type: string;
    amount: number;
    status: string;
  }>;
}

export interface SettingsData {
  ngoName: string;
  address: string;
  phone: string;
  email: string;
  defaultInterestRate: number;
  maxLoanAmount: number;
}
