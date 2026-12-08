import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Landmark,
  Plus,
  Filter,
  Calculator,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api/client';
import { LoanItem, Group, Member } from '../types';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const Loans: React.FC = () => {
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [groupFilter, setGroupFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Issue Loan Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('10000');
  const [interestRate, setInterestRate] = useState('1.0');
  const [purpose, setPurpose] = useState('Vegetable Vending Cart and Stock Inventory');
  const [repaymentDuration, setRepaymentDuration] = useState('6');
  const [loanDate, setLoanDate] = useState(new Date().toISOString().split('T')[0]);
  const [overrideWarning, setOverrideWarning] = useState(false);

  // Live Group Fund Status for the selected group
  const [groupFundInfo, setGroupFundInfo] = useState<{
    availableFund: number;
    totalSavings: number;
    outstandingLoans: number;
  } | null>(null);

  const { success, error: toastError } = useToast();

  const fetchLoans = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ loans: LoanItem[] }>(
        `/loans?groupId=${groupFilter}&status=${statusFilter}`
      );
      setLoans(res.loans);
    } catch (err: any) {
      toastError(err.message || 'Failed to load loans');
    } finally {
      setLoading(false);
    }
  };

  const fetchInitialData = async () => {
    try {
      const [groupsRes, membersRes, settingsRes] = await Promise.all([
        api.get<{ groups: Group[] }>('/groups'),
        api.get<{ members: Member[] }>('/members'),
        api.get<{ settings: { defaultInterestRate: number } }>('/settings'),
      ]);
      setGroups(groupsRes.groups);
      setMembers(membersRes.members);
      setInterestRate(String(settingsRes.settings.defaultInterestRate));
      if (groupsRes.groups.length > 0 && !selectedGroupId) {
        setSelectedGroupId(groupsRes.groups[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchLoans();
  }, [groupFilter, statusFilter]);

  // Query group fund when selected group changes
  useEffect(() => {
    if (selectedGroupId) {
      const g = groups.find((grp) => grp.id === selectedGroupId);
      if (g) {
        setGroupFundInfo({
          availableFund: g.availableFund || 0,
          totalSavings: g.totalSavings || 0,
          outstandingLoans: g.outstandingLoans || 0,
        });
      }
    }
  }, [selectedGroupId, groups]);

  // Filter members belonging to the selected group in modal
  const modalMembers = members.filter((m) => m.groupId === selectedGroupId && m.status === 'Active');

  useEffect(() => {
    if (modalMembers.length > 0 && (!selectedMemberId || !modalMembers.some((m) => m.id === selectedMemberId))) {
      setSelectedMemberId(modalMembers[0].id);
    }
  }, [selectedGroupId, members]);

  // Live Dynamic Calculations (Requirement 16)
  const numPrincipal = Number(principalAmount) || 0;
  const numRate = interestRate.trim() === '' ? 1 : Number(interestRate);
  const principalPaise = Math.round(numPrincipal * 100);
  const interestPaise = Math.floor((principalPaise * Math.round(numRate * 100) + 5000) / 10000);
  const calculatedInterest = interestPaise / 100;
  const calculatedTotalPayable = (principalPaise + interestPaise) / 100;

  // Live Safety Check (Requirement 17)
  const currentAvailableFund = groupFundInfo?.availableFund || 0;
  const isInsufficientFund = numPrincipal > currentAvailableFund;
  const remainingFund = currentAvailableFund - numPrincipal;

  const handleIssueLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || !selectedMemberId || numPrincipal <= 0) {
      toastError('Please fill in all loan details.');
      return;
    }

    if (isInsufficientFund && !overrideWarning) {
      toastError(
        `Insufficient group fund balance (₹${currentAvailableFund.toLocaleString(
          'en-IN'
        )}). Enable Admin Override if you intend to proceed.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<any>('/loans', {
        groupId: selectedGroupId,
        memberId: selectedMemberId,
        principalAmount: numPrincipal,
        interestRate: numRate,
        loanDate,
        purpose: purpose.trim(),
        repaymentDuration: Number(repaymentDuration),
        overrideInsufficientFund: overrideWarning,
      });

      success(res.message || 'Loan disbursed successfully!');
      setIsModalOpen(false);
      setOverrideWarning(false);
      fetchLoans();
      fetchInitialData();
    } catch (err: any) {
      toastError(err.message || 'Failed to issue loan');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
            Micro-Loan Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Issue community micro-loans, track repayments, and check available group funds.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ExportCsvButton
            filename="loans_register"
            data={loans.map((l) => ({
              'Loan ID': l.loanCode,
              Member: l.memberName,
              Group: l.groupName,
              Principal: l.principalAmount,
              'Interest Rate': `${l.interestRate}%`,
              Interest: l.interestAmount,
              'Total Payable': l.totalPayable,
              Repaid: l.amountRepaid,
              Outstanding: l.outstandingAmount,
              Status: l.status,
              'Loan Date': l.loanDate,
              Purpose: l.purpose,
            }))}
          />
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-brand-600 to-purple-600 hover:from-brand-700 hover:to-purple-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Issue Loan</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-purple-600" />
            Filter Records:
          </span>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-purple-600"
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-purple-600"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Fully Paid">Fully Paid</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>

        <div className="text-xs font-semibold text-slate-500">
          Showing <span className="font-bold text-slate-800">{loans.length}</span> loans
        </div>
      </div>

      {/* Loans Table */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3.5 px-6">Loan ID</th>
                  <th className="py-3.5 px-6">Member</th>
                  <th className="py-3.5 px-6">Group</th>
                  <th className="py-3.5 px-6 text-right">Principal</th>
                  <th className="py-3.5 px-6 text-center">Interest</th>
                  <th className="py-3.5 px-6 text-right">Total Payable</th>
                  <th className="py-3.5 px-6 text-right">Repaid</th>
                  <th className="py-3.5 px-6 text-right">Outstanding</th>
                  <th className="py-3.5 px-6 text-center">Status</th>
                  <th className="py-3.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-6 font-mono text-xs font-bold text-purple-700">
                      <Link to={`/loans/${loan.id}`} className="hover:underline">
                        {loan.loanCode}
                      </Link>
                    </td>
                    <td className="py-3.5 px-6">
                      <Link to={`/members/${loan.memberId}`} className="font-bold text-slate-800 hover:text-purple-600">
                        {loan.memberName}
                      </Link>
                      <p className="text-[11px] text-slate-400 font-mono">{loan.memberCode}</p>
                    </td>
                    <td className="py-3.5 px-6 text-slate-600 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 font-medium">
                        {loan.groupName}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right font-medium text-slate-800">
                      {formatCurrency(loan.principalAmount)}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-xs font-semibold">
                        {loan.interestRate}% ({formatCurrency(loan.interestAmount)})
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-slate-900">
                      {formatCurrency(loan.totalPayable)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-semibold text-emerald-700">
                      {formatCurrency(loan.amountRepaid)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-rose-700 whitespace-nowrap">
                      {formatCurrency(loan.outstandingAmount)}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <Badge status={loan.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <Link
                        to={`/loans/${loan.id}`}
                        className="text-xs font-bold text-purple-600 hover:text-purple-800 inline-flex items-center gap-1"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Issue Loan Modal (Requirements 15, 16, 17) */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Issue Micro-Loan to Member" maxWidth="xl">
        <form onSubmit={handleIssueLoan} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Select Group *
              </label>
              <select
                required
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600 font-semibold"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.groupCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Borrower Member *
              </label>
              <select
                required
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600 font-semibold"
              >
                {modalMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.memberCode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Loan Principal (₹) *
              </label>
              <input
                type="number"
                required
                min="500"
                step="0.01"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                placeholder="10000"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:ring-2 focus:ring-purple-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Interest Rate (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="20"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                placeholder="1.0"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Duration (Months) *
              </label>
              <input
                type="number"
                required
                min="1"
                max="36"
                value={repaymentDuration}
                onChange={(e) => setRepaymentDuration(e.target.value)}
                placeholder="6"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Disbursement Date *
              </label>
              <input
                type="date"
                required
                value={loanDate}
                onChange={(e) => setLoanDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Livelihood Purpose *
              </label>
              <input
                type="text"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g. Tailoring sewing machine, vegetable cart..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600"
              />
            </div>
          </div>

          {/* DYNAMIC LIVE CALCULATION PREVIEW BOX (Requirement 16) */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-100 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-purple-900 mb-1">
              <Calculator className="w-4 h-4 text-purple-600" />
              <span>Live Loan Calculation Preview:</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2 bg-white rounded-xl border border-purple-100">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Principal</span>
                <span className="font-extrabold text-slate-800 text-sm">{formatCurrency(numPrincipal)}</span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-purple-100">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Interest Rate</span>
                <span className="font-extrabold text-purple-700 text-sm">{numRate}%</span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-purple-100">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Interest Amount</span>
                <span className="font-extrabold text-purple-700 text-sm">+{formatCurrency(calculatedInterest)}</span>
              </div>
              <div className="p-2 bg-purple-600 text-white rounded-xl shadow-sm">
                <span className="text-purple-200 block text-[10px] uppercase font-bold">Total Repayment</span>
                <span className="font-extrabold text-white text-sm">{formatCurrency(calculatedTotalPayable)}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 font-mono">
              Formula: interest = {formatCurrency(numPrincipal)} × {numRate}% = {formatCurrency(calculatedInterest)} • Total = {formatCurrency(calculatedTotalPayable)}
            </p>
          </div>

          {/* LOAN VALIDATION & GROUP FUND SAFETY (Requirement 17) */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Available Group Fund:</span>
              <span className="font-bold text-slate-800 font-mono">{formatCurrency(currentAvailableFund)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Requested Loan:</span>
              <span className="font-bold text-purple-700 font-mono">{formatCurrency(numPrincipal)}</span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-slate-200">
              <span className="font-bold text-slate-700">Remaining Group Balance:</span>
              <span
                className={`font-extrabold font-mono text-sm ${
                  remainingFund < 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(remainingFund)}
              </span>
            </div>

            {isInsufficientFund && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1.5 flex-1">
                  <p className="font-bold">Insufficient Group Funds Warning!</p>
                  <p className="text-[11px] leading-relaxed text-rose-700">
                    The requested loan amount ({formatCurrency(numPrincipal)}) exceeds the available group fund balance (
                    {formatCurrency(currentAvailableFund)}) by {formatCurrency(numPrincipal - currentAvailableFund)}.
                  </p>
                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={overrideWarning}
                      onChange={(e) => setOverrideWarning(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4"
                    />
                    <span className="font-bold text-rose-950 text-xs">Authorize Admin Override for this loan</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (isInsufficientFund && !overrideWarning)}
              className="px-5 py-2 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md transition-colors disabled:opacity-50"
            >
              {submitting ? 'Disbursing...' : 'Disburse Micro-Loan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
