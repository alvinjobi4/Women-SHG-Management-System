import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  PiggyBank,
  Landmark,
  Receipt,
  Printer,
  TrendingUp,
  Download,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '../api/client';
import { Badge } from '../components/common/Badge';
import { SkeletonCard, SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';

export const Reports: React.FC = () => {
  const [activeReport, setActiveReport] = useState<'savings' | 'loans' | 'repayments' | 'performance'>('savings');
  const [loading, setLoading] = useState(true);

  const [savingsReport, setSavingsReport] = useState<any>(null);
  const [loansReport, setLoansReport] = useState<any>(null);
  const [repaymentsReport, setRepaymentsReport] = useState<any>(null);
  const [performanceReport, setPerformanceReport] = useState<any>(null);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);
        const [savRes, lnRes, repRes, perfRes] = await Promise.all([
          api.get<any>('/reports/savings'),
          api.get<any>('/reports/loans'),
          api.get<any>('/reports/repayments'),
          api.get<any>('/reports/group-performance'),
        ]);
        setSavingsReport(savRes);
        setLoansReport(lnRes);
        setRepaymentsReport(repRes);
        setPerformanceReport(perfRes.performance);
      } catch (err) {
        console.error('Failed to load reports:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const COLORS = ['#7c3aed', '#10b981', '#3b82f6', '#f59e0b', '#ec4899'];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-20 bg-slate-200 rounded-2xl animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonTable rows={8} />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
            Performance & Audit Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Transparent financial reporting for Christ University NGO review, donors, and group audits.
          </p>
        </div>
        <div className="flex items-center gap-3 no-print">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl shadow-sm transition-all"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Report Selection Tabs */}
      <div className="border-b border-slate-200 flex flex-wrap items-center gap-2 no-print">
        <button
          onClick={() => setActiveReport('savings')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeReport === 'savings'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <PiggyBank className="w-4 h-4" />
          <span>Savings Report</span>
        </button>

        <button
          onClick={() => setActiveReport('loans')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeReport === 'loans'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span>Micro-Loan Report</span>
        </button>

        <button
          onClick={() => setActiveReport('repayments')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeReport === 'repayments'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Repayment Report</span>
        </button>

        <button
          onClick={() => setActiveReport('performance')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeReport === 'performance'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Group Performance Benchmarks</span>
        </button>
      </div>

      {/* REPORT 1: SAVINGS REPORT */}
      {activeReport === 'savings' && savingsReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase">Total Accumulated Savings</span>
              <p className="text-2xl font-extrabold text-slate-800 mt-1">
                {formatCurrency(savingsReport.summary.totalSavings)}
              </p>
              <p className="text-xs text-slate-400 mt-1">Across all active groups</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase">Active Enrolled Members</span>
              <p className="text-2xl font-extrabold text-purple-700 mt-1">{savingsReport.summary.totalMembers}</p>
              <p className="text-xs text-slate-400 mt-1">Contributing women</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase">Average Saving Per Member</span>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {formatCurrency(savingsReport.summary.averageSavingPerMember)}
              </p>
              <p className="text-xs text-slate-400 mt-1">Individual contribution avg</p>
            </div>
          </div>

          {/* Group-wise Savings Breakdown */}
          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">Group-Wise Savings Distribution</h3>
              <ExportCsvButton
                filename="savings_group_wise_report"
                data={savingsReport.groupWise.map((g: any) => ({
                  'Group Code': g.groupCode,
                  'Group Name': g.groupName,
                  'Member Count': g.memberCount,
                  'Total Savings': g.totalSavings,
                  'Average Per Member': g.averagePerMember,
                }))}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-3 px-6">Group Code</th>
                    <th className="py-3 px-6">Group Name</th>
                    <th className="py-3 px-6 text-center">Members</th>
                    <th className="py-3 px-6 text-right">Total Savings</th>
                    <th className="py-3 px-6 text-right">Average / Member</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {savingsReport.groupWise.map((g: any) => (
                    <tr key={g.groupId} className="hover:bg-slate-50">
                      <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-600">{g.groupCode}</td>
                      <td className="py-3.5 px-6 font-bold text-slate-800">{g.groupName}</td>
                      <td className="py-3.5 px-6 text-center">{g.memberCount}</td>
                      <td className="py-3.5 px-6 text-right font-bold text-purple-900">
                        {formatCurrency(g.totalSavings)}
                      </td>
                      <td className="py-3.5 px-6 text-right text-emerald-700 font-semibold">
                        {formatCurrency(g.averagePerMember)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT 2: LOANS REPORT */}
      {activeReport === 'loans' && loansReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Capital Disbursed</span>
              <p className="text-xl font-extrabold text-slate-800 mt-1">
                {formatCurrency(loansReport.summary.totalPrincipalDisbursed)}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{loansReport.summary.totalLoansIssued} loans issued</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Interest Income Earned</span>
              <p className="text-xl font-extrabold text-purple-700 mt-1">
                {formatCurrency(loansReport.summary.totalInterestEarned)}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">At 1% dynamic interest</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Recovered</span>
              <p className="text-xl font-extrabold text-emerald-700 mt-1">
                {formatCurrency(loansReport.summary.totalRepaid)}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{loansReport.summary.fullyPaidLoans} fully closed</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Outstanding Active</span>
              <p className="text-xl font-extrabold text-rose-700 mt-1">
                {formatCurrency(loansReport.summary.totalOutstanding)}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{loansReport.summary.activeLoans + loansReport.summary.partiallyPaidLoans} active loans</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">All Micro-Loans Ledger</h3>
              <ExportCsvButton
                filename="micro_loans_full_report"
                data={loansReport.loans.map((l: any) => ({
                  'Loan Code': l.loanCode,
                  Member: l.memberName,
                  Group: l.groupName,
                  Principal: l.principalAmount,
                  'Interest Rate': `${l.interestRate}%`,
                  Interest: l.interestAmount,
                  'Total Payable': l.totalPayable,
                  Repaid: l.amountRepaid,
                  Outstanding: l.outstandingAmount,
                  Status: l.status,
                  Date: l.loanDate,
                  Purpose: l.purpose,
                }))}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-3 px-6">Loan ID</th>
                    <th className="py-3 px-6">Member</th>
                    <th className="py-3 px-6">Group</th>
                    <th className="py-3 px-6 text-right">Principal</th>
                    <th className="py-3 px-6 text-right">Interest (1%)</th>
                    <th className="py-3 px-6 text-right">Total Payable</th>
                    <th className="py-3 px-6 text-right">Outstanding</th>
                    <th className="py-3 px-6 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loansReport.loans.map((l: any) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-purple-700">{l.loanCode}</td>
                      <td className="py-3.5 px-6 font-bold text-slate-800">{l.memberName}</td>
                      <td className="py-3.5 px-6 text-xs text-slate-600">{l.groupName}</td>
                      <td className="py-3.5 px-6 text-right font-medium text-slate-700">
                        {formatCurrency(l.principalAmount)}
                      </td>
                      <td className="py-3.5 px-6 text-right text-xs text-purple-700 font-semibold">
                        +{formatCurrency(l.interestAmount)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-bold text-slate-900">
                        {formatCurrency(l.totalPayable)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-bold text-rose-700">
                        {formatCurrency(l.outstandingAmount)}
                      </td>
                      <td className="py-3.5 px-6 text-center">
                        <Badge status={l.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT 3: REPAYMENT REPORT */}
      {activeReport === 'repayments' && repaymentsReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase">Total Installments Collected</span>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {formatCurrency(repaymentsReport.summary.totalRepaymentsAmount)}
              </p>
              <p className="text-xs text-slate-400 mt-1">Principal & interest recovered</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 uppercase">Number of Repayment Events</span>
              <p className="text-2xl font-extrabold text-slate-800 mt-1">
                {repaymentsReport.summary.totalRepaymentsCount}
              </p>
              <p className="text-xs text-slate-400 mt-1">Logged in transaction ledger</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">Repayments Audit Record</h3>
              <ExportCsvButton
                filename="repayments_audit_report"
                data={repaymentsReport.repayments.map((r: any) => ({
                  Date: r.date,
                  'Repayment Code': r.repaymentCode,
                  'Loan Code': r.loanCode,
                  Member: r.memberName,
                  Group: r.groupName,
                  Amount: r.amount,
                  'Remaining Balance': r.remainingBalance,
                }))}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-3 px-6">Payment Date</th>
                    <th className="py-3 px-6">Repayment ID</th>
                    <th className="py-3 px-6">Loan ID</th>
                    <th className="py-3 px-6">Member</th>
                    <th className="py-3 px-6">Group</th>
                    <th className="py-3 px-6 text-right">Amount</th>
                    <th className="py-3 px-6 text-right">Remaining Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {repaymentsReport.repayments.map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-6 text-slate-500 text-xs">{formatDate(r.date)}</td>
                      <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-700">{r.repaymentCode}</td>
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-purple-700">{r.loanCode}</td>
                      <td className="py-3.5 px-6 font-bold text-slate-800">{r.memberName}</td>
                      <td className="py-3.5 px-6 text-slate-600 text-xs">{r.groupName}</td>
                      <td className="py-3.5 px-6 text-right font-bold text-emerald-700">{formatCurrency(r.amount)}</td>
                      <td className="py-3.5 px-6 text-right font-bold text-slate-800">
                        {formatCurrency(r.remainingBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT 4: GROUP PERFORMANCE BENCHMARKS */}
      {activeReport === 'performance' && performanceReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Group Savings Chart */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-4">Total Group Savings Comparison</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={performanceReport}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v / 1000}k`}
                    />
                    <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                    <Bar dataKey="totalSavings" name="Total Savings" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Group Loans vs Repayments Chart */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-4">Disbursed Capital vs Recovered</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={performanceReport}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v / 1000}k`}
                    />
                    <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                    <Legend />
                    <Bar dataKey="totalLoansDisbursed" name="Loans Disbursed" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="totalRepaid" name="Repayments Recovered" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Group Performance Summary Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">Comprehensive Group Comparison</h3>
              <ExportCsvButton
                filename="group_performance_comparison"
                data={performanceReport.map((p: any) => ({
                  'Group Code': p.groupCode,
                  'Group Name': p.name,
                  Members: p.memberCount,
                  'Total Savings': p.totalSavings,
                  'Loans Disbursed': p.totalLoansDisbursed,
                  'Total Repaid': p.totalRepaid,
                  'Outstanding Balance': p.outstandingLoans,
                  'Available Fund': p.availableFund,
                  'Recovery Rate': `${p.repaymentRate}%`,
                }))}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-3 px-6">Group</th>
                    <th className="py-3 px-6 text-center">Members</th>
                    <th className="py-3 px-6 text-right">Savings</th>
                    <th className="py-3 px-6 text-right">Loans Disbursed</th>
                    <th className="py-3 px-6 text-right">Repayments</th>
                    <th className="py-3 px-6 text-right">Outstanding</th>
                    <th className="py-3 px-6 text-right">Available Fund</th>
                    <th className="py-3 px-6 text-center">Recovery Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {performanceReport.map((p: any) => (
                    <tr key={p.groupId} className="hover:bg-slate-50">
                      <td className="py-3.5 px-6 font-bold text-slate-800">
                        {p.name} <span className="font-mono text-xs font-normal text-slate-500">({p.groupCode})</span>
                      </td>
                      <td className="py-3.5 px-6 text-center">{p.memberCount}</td>
                      <td className="py-3.5 px-6 text-right font-bold text-purple-900">
                        {formatCurrency(p.totalSavings)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-medium text-slate-700">
                        {formatCurrency(p.totalLoansDisbursed)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-bold text-emerald-700">
                        {formatCurrency(p.totalRepaid)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-bold text-rose-700">
                        {formatCurrency(p.outstandingLoans)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-extrabold text-emerald-800 font-mono">
                        {formatCurrency(p.availableFund)}
                      </td>
                      <td className="py-3.5 px-6 text-center">
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {p.repaymentRate}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
