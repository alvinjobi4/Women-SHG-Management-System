import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Users2,
  PiggyBank,
  Landmark,
  Clock,
  ArrowLeft,
  Calendar,
  Wallet,
  Coins,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { GroupDetails as IGroupDetails } from '../types';
import { Badge } from '../components/common/Badge';
import { SkeletonCard, SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';

export const GroupDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [group, setGroup] = useState<IGroupDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'members' | 'savings' | 'loans' | 'transactions'>('members');

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        setLoading(true);
        const res = await api.get<{ group: IGroupDetails }>(`/groups/${id}`);
        setGroup(res.group);
      } catch (err) {
        console.error('Failed to load group details:', err);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchDetails();
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 bg-slate-200 rounded-2xl animate-pulse"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
        <SkeletonTable rows={8} />
      </div>
    );
  }

  if (!group) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">Group record not found.</p>
        <Link to="/groups" className="mt-4 inline-block text-purple-600 font-bold">
          &larr; Back to Groups
        </Link>
      </div>
    );
  }

  const { summary } = group;

  return (
    <div className="space-y-6 pb-12">
      {/* Back Button & Header */}
      <div>
        <Link
          to="/groups"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-purple-600 transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Groups</span>
        </Link>

        {/* Group Profile Header */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xl flex-shrink-0 shadow-inner">
              <Users2 className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
                  {group.name}
                </h1>
                <span className="text-xs font-bold font-mono px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">
                  {group.groupCode}
                </span>
                <Badge status={group.status} />
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-xl">{group.description}</p>
              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Formed: {formatDate(group.formationDate)}
                </span>
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                  Bank Ref: <span className="font-mono text-slate-600 font-semibold">{group.bankReference}</span>
                </span>
                <span>
                  Contribution:{' '}
                  <span className="font-bold text-slate-700">{formatCurrency(group.monthlyContribution)}/mo</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Available Group Fund Highlight Banner (Requirement 27) */}
      <div className="bg-gradient-to-r from-purple-900 via-brand-900 to-indigo-950 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 border border-purple-800/40">
        <div className="space-y-1 text-center md:text-left">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-xs font-semibold backdrop-blur-sm">
            <Wallet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Group Liquidity & Lending Capacity</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-['Outfit']">
            Available Fund: {formatCurrency(summary.availableFund)}
          </h2>
          <p className="text-xs text-brand-200 font-light max-w-md">
            Verified savings and repayments, minus loan principal disbursed.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/loans"
            className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all flex items-center gap-1.5"
          >
            <Landmark className="w-4 h-4" />
            <span>Issue Loan From Fund</span>
          </Link>
          <Link
            to="/savings"
            className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold rounded-xl backdrop-blur-sm transition-all border border-white/10"
          >
            Add Contribution
          </Link>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Members</span>
            <Users2 className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{summary.memberCount}</p>
          <p className="text-[11px] text-slate-400 mt-1">Enrolled women</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Savings</span>
            <PiggyBank className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(summary.totalSavings)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Accumulated fund</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Loans Disbursed</span>
            <Landmark className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(summary.totalLoansAmount)}</p>
          <p className="text-[11px] text-slate-400 mt-1">{group.loans.length} total loans issued</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Outstanding Loans</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(summary.outstandingLoans)}</p>
          <p className="text-[11px] text-slate-400 mt-1">{summary.activeLoansCount} active loans</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Interest Earned</span>
            <Coins className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-800">{formatCurrency(summary.interestCollected)}</p>
          <p className="text-[11px] text-slate-400 mt-1">1% interest income</p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 flex items-center gap-2">
        <button
          onClick={() => setActiveTab('members')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'members'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users2 className="w-4 h-4" />
          <span>Members ({group.members.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('savings')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'savings'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <PiggyBank className="w-4 h-4" />
          <span>Savings History ({group.savings.length})</span>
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
          <span>Loans Issued ({group.loans.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'transactions'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Transactions ({group.transactions.length})</span>
        </button>
      </div>

      {/* Tab 1: Members */}
      {activeTab === 'members' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Members Enrolled in {group.name}</h3>
            <ExportCsvButton
              filename={`${group.name}_members`}
              data={group.members.map((m) => ({
                'Member Code': m.memberCode,
                Name: m.name,
                Phone: m.phone,
                Address: m.address,
                'Join Date': m.joinDate,
                'Total Savings': m.totalSavings,
                'Active Loan': m.hasActiveLoan ? 'Yes' : 'No',
                'Active Outstanding': m.activeLoanOutstanding,
                Status: m.status,
              }))}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3 px-6">Member Code</th>
                  <th className="py-3 px-6">Name</th>
                  <th className="py-3 px-6">Phone</th>
                  <th className="py-3 px-6">Total Savings</th>
                  <th className="py-3 px-6">Active Loan</th>
                  <th className="py-3 px-6">Outstanding</th>
                  <th className="py-3 px-6 text-center">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {group.members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-600">{m.memberCode}</td>
                    <td className="py-3.5 px-6 font-bold text-slate-800">{m.name}</td>
                    <td className="py-3.5 px-6 text-slate-600 text-xs">{m.phone}</td>
                    <td className="py-3.5 px-6 font-bold text-emerald-700">{formatCurrency(m.totalSavings)}</td>
                    <td className="py-3.5 px-6">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          m.hasActiveLoan ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {m.hasActiveLoan ? 'Yes' : 'None'}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 font-semibold text-rose-700">
                      {m.activeLoanOutstanding > 0 ? formatCurrency(m.activeLoanOutstanding) : '₹0'}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <Badge status={m.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <Link
                        to={`/members/${m.id}`}
                        className="text-xs font-bold text-purple-600 hover:text-purple-800"
                      >
                        View Profile &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Savings History */}
      {activeTab === 'savings' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Savings Records for {group.name}</h3>
            <ExportCsvButton
              filename={`${group.name}_savings`}
              data={group.savings.map((s) => ({
                Date: s.paymentDate,
                Member: s.memberName,
                Month: `${s.month}/${s.year}`,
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
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-6">Month / Year</th>
                  <th className="py-3 px-6 text-right">Amount</th>
                  <th className="py-3 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {group.savings.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 text-xs text-slate-500">{formatDate(s.paymentDate)}</td>
                    <td className="py-3 px-6 font-medium text-slate-800">{s.memberName}</td>
                    <td className="py-3 px-6 text-xs font-mono text-slate-600">
                      Month {s.month}, {s.year}
                    </td>
                    <td className="py-3 px-6 text-right font-bold text-slate-800">{formatCurrency(s.amount)}</td>
                    <td className="py-3 px-6 text-center">
                      <Badge status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Loans */}
      {activeTab === 'loans' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Loans Issued to {group.name} Members</h3>
            <ExportCsvButton
              filename={`${group.name}_loans`}
              data={group.loans.map((l) => ({
                'Loan Code': l.loanCode,
                Member: l.memberName,
                Principal: l.principalAmount,
                'Interest (1%)': l.interestAmount,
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
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3 px-6">Loan ID</th>
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-6 text-right">Principal</th>
                  <th className="py-3 px-6 text-right">Interest (1%)</th>
                  <th className="py-3 px-6 text-right">Total Payable</th>
                  <th className="py-3 px-6 text-right">Outstanding</th>
                  <th className="py-3 px-6 text-center">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {group.loans.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-600">{l.loanCode}</td>
                    <td className="py-3.5 px-6 font-medium text-slate-800">{l.memberName}</td>
                    <td className="py-3.5 px-6 text-right font-medium text-slate-700">
                      {formatCurrency(l.principalAmount)}
                    </td>
                    <td className="py-3.5 px-6 text-right text-xs text-purple-700 font-semibold">
                      +{formatCurrency(l.interestAmount)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-slate-800">
                      {formatCurrency(l.totalPayable)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-rose-700">
                      {formatCurrency(l.outstandingAmount)}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <Badge status={l.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <Link to={`/loans/${l.id}`} className="text-xs font-bold text-purple-600 hover:text-purple-800">
                        View &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Transactions */}
      {activeTab === 'transactions' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Activity Trail for {group.name}</h3>
            <ExportCsvButton
              filename={`${group.name}_transactions`}
              data={group.transactions.map((tx) => ({
                Date: tx.date,
                Code: tx.transactionCode,
                Member: tx.memberName,
                Type: tx.type,
                Amount: tx.amount,
                Status: tx.status,
              }))}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-6">Tx Code</th>
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-6">Type</th>
                  <th className="py-3 px-6 text-right">Amount</th>
                  <th className="py-3 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {group.transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 text-xs text-slate-500">{formatDate(tx.date)}</td>
                    <td className="py-3 px-6 font-mono text-xs text-slate-600">{tx.transactionCode}</td>
                    <td className="py-3 px-6 font-medium text-slate-800">{tx.memberName}</td>
                    <td className="py-3 px-6">
                      <Badge status={tx.type} />
                    </td>
                    <td className="py-3 px-6 text-right font-bold text-slate-800">{formatCurrency(tx.amount)}</td>
                    <td className="py-3 px-6 text-center">
                      <Badge status={tx.status} />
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
