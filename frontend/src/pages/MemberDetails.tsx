import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  User,
  Phone,
  MapPin,
  Calendar,
  PiggyBank,
  Landmark,
  Receipt,
  Clock,
  ArrowLeft,
  Coins,
} from 'lucide-react';
import { api } from '../api/client';
import { MemberDetails as IMemberDetails } from '../types';
import { Badge } from '../components/common/Badge';
import { SkeletonCard, SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';

export const MemberDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [member, setMember] = useState<IMemberDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'savings' | 'loans' | 'repayments'>('savings');

  useEffect(() => {
    const fetchMember = async () => {
      try {
        setLoading(true);
        const res = await api.get<{ member: IMemberDetails }>(`/members/${id}`);
        setMember(res.member);
      } catch (err) {
        console.error('Failed to load member profile:', err);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchMember();
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 bg-slate-200 rounded-2xl animate-pulse"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
        <SkeletonTable rows={6} />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">Member profile not found.</p>
        <Link to="/members" className="mt-4 inline-block text-purple-600 font-bold">
          &larr; Back to Member Directory
        </Link>
      </div>
    );
  }

  const { financialSummary } = member;

  return (
    <div className="space-y-6 pb-12">
      {/* Back Button */}
      <div>
        <Link
          to="/members"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-purple-600 transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Member Directory</span>
        </Link>

        {/* Member Profile Header */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-600 to-purple-400 text-white flex items-center justify-center font-bold text-2xl flex-shrink-0 shadow-lg shadow-purple-900/20">
              {member.name.charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
                  {member.name}
                </h1>
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">
                  {member.memberCode}
                </span>
                <Badge status={member.status} />
              </div>
              <p className="text-xs font-semibold text-purple-700 mt-1">
                Self-Help Group: <span className="font-bold">{member.group}</span> ({member.groupCode})
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
                <span className="flex items-center gap-1 font-mono text-slate-700">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {member.phone}
                </span>
                <span className="flex items-center gap-1 text-slate-600">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {member.address}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Joined: {formatDate(member.joinDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/savings"
              className="px-4 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold rounded-xl transition-all"
            >
              Record Contribution
            </Link>
            <Link
              to="/loans"
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
            >
              Issue Loan
            </Link>
          </div>
        </div>
      </div>

      {/* Financial Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Savings</span>
            <PiggyBank className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(financialSummary.totalSavings)}</p>
          <p className="text-[11px] text-slate-400 mt-1">{member.savingsHistory.length} monthly contributions</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Loans Taken</span>
            <Landmark className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(financialSummary.totalLoansTaken)}</p>
          <p className="text-[11px] text-slate-400 mt-1">{member.loanHistory.length} total loans issued</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Repaid</span>
            <Receipt className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(financialSummary.totalRepaid)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Capital & interest returned</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Outstanding Loan</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700">{formatCurrency(financialSummary.outstandingLoan)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Remaining balance</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Interest Paid</span>
            <Coins className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(financialSummary.interestPaid)}</p>
          <p className="text-[11px] text-slate-400 mt-1">At 1% interest rate</p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 flex items-center gap-2">
        <button
          onClick={() => setActiveTab('savings')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'savings'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <PiggyBank className="w-4 h-4" />
          <span>Savings History ({member.savingsHistory.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('loans')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'loans'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span>Loan History ({member.loanHistory.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('repayments')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'repayments'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Repayment History ({member.repaymentHistory.length})</span>
        </button>
      </div>

      {/* Tab 1: Savings History */}
      {activeTab === 'savings' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Monthly Savings Contributions</h3>
            <ExportCsvButton
              filename={`${member.memberCode}_savings_ledger`}
              data={member.savingsHistory.map((s) => ({
                Date: s.date,
                Month: s.month,
                Amount: s.amount,
                Status: s.status,
              }))}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3 px-6">Payment Date</th>
                  <th className="py-3 px-6">Month</th>
                  <th className="py-3 px-6 text-right">Amount</th>
                  <th className="py-3 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {member.savingsHistory.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 text-slate-500 text-xs">{formatDate(s.date)}</td>
                    <td className="py-3.5 px-6 font-semibold text-slate-800">{s.month}</td>
                    <td className="py-3.5 px-6 text-right font-bold text-slate-800">{formatCurrency(s.amount)}</td>
                    <td className="py-3.5 px-6 text-center">
                      <Badge status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Loan History */}
      {activeTab === 'loans' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Micro-Loan History</h3>
            <ExportCsvButton
              filename={`${member.memberCode}_loans_ledger`}
              data={member.loanHistory.map((l) => ({
                'Loan ID': l.loanCode,
                Principal: l.amount,
                Interest: l.interest,
                'Total Payable': l.totalPayable,
                Repaid: l.amountRepaid,
                Outstanding: l.outstanding,
                Status: l.status,
                Date: l.loanDate,
                Purpose: l.purpose,
              }))}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3 px-6">Loan ID</th>
                  <th className="py-3 px-6">Loan Date</th>
                  <th className="py-3 px-6">Purpose</th>
                  <th className="py-3 px-6 text-right">Principal</th>
                  <th className="py-3 px-6 text-right">Interest (1%)</th>
                  <th className="py-3 px-6 text-right">Total Payable</th>
                  <th className="py-3 px-6 text-right">Outstanding</th>
                  <th className="py-3 px-6 text-center">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {member.loanHistory.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 font-mono text-xs font-bold text-purple-700">{l.loanCode}</td>
                    <td className="py-3.5 px-6 text-xs text-slate-500">{formatDate(l.loanDate)}</td>
                    <td className="py-3.5 px-6 text-slate-700 text-xs font-medium max-w-xs truncate">{l.purpose}</td>
                    <td className="py-3.5 px-6 text-right font-medium text-slate-700">{formatCurrency(l.amount)}</td>
                    <td className="py-3.5 px-6 text-right text-xs text-purple-700 font-semibold">
                      +{formatCurrency(l.interest)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-slate-800">{formatCurrency(l.totalPayable)}</td>
                    <td className="py-3.5 px-6 text-right font-bold text-rose-700">{formatCurrency(l.outstanding)}</td>
                    <td className="py-3.5 px-6 text-center">
                      <Badge status={l.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <Link to={`/loans/${l.id}`} className="text-xs font-bold text-purple-600 hover:text-purple-800">
                        Details &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Repayment History */}
      {activeTab === 'repayments' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Repayment Records</h3>
            <ExportCsvButton
              filename={`${member.memberCode}_repayments_ledger`}
              data={member.repaymentHistory.map((r) => ({
                Date: r.date,
                Code: r.repaymentCode,
                'Loan ID': r.loanCode,
                Amount: r.amount,
                'Remaining Balance': r.remainingBalance,
              }))}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3 px-6">Payment Date</th>
                  <th className="py-3 px-6">Repayment ID</th>
                  <th className="py-3 px-6">Associated Loan</th>
                  <th className="py-3 px-6 text-right">Amount Repaid</th>
                  <th className="py-3 px-6 text-right">Remaining Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {member.repaymentHistory.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 text-slate-500 text-xs">{formatDate(r.date)}</td>
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-600">{r.repaymentCode}</td>
                    <td className="py-3.5 px-6 font-mono text-xs font-bold text-purple-700">{r.loanCode}</td>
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
      )}
    </div>
  );
};
