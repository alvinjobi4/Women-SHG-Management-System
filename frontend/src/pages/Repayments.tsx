import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Plus, Filter, ArrowRight, ShieldCheck, Calculator } from 'lucide-react';
import { api } from '../api/client';
import { RepaymentItem, LoanItem, Group } from '../types';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const Repayments: React.FC = () => {
  const [repayments, setRepayments] = useState<RepaymentItem[]>([]);
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [groupFilter, setGroupFilter] = useState('all');

  // Record Repayment Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedLoanId, setSelectedLoanId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('2500');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);

  const { success, error: toastError } = useToast();

  const fetchRepayments = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ repayments: RepaymentItem[] }>(
        `/repayments?groupId=${groupFilter}`
      );
      setRepayments(res.repayments);
    } catch (err: any) {
      toastError(err.message || 'Failed to load repayments');
    } finally {
      setLoading(false);
    }
  };

  const fetchLoansAndGroups = async () => {
    try {
      const [loansRes, groupsRes] = await Promise.all([
        api.get<{ loans: LoanItem[] }>('/loans'),
        api.get<{ groups: Group[] }>('/groups'),
      ]);
      // Only loans that still have outstanding balance
      const activeUnsettled = loansRes.loans.filter(
        (l) => (l.status === 'Active' || l.status === 'Partially Paid') && l.outstandingAmount > 0
      );
      setLoans(activeUnsettled);
      setGroups(groupsRes.groups);
      if (activeUnsettled.length > 0 && !selectedLoanId) {
        setSelectedLoanId(activeUnsettled[0].id);
        setPaymentAmount(String(Math.min(2500, activeUnsettled[0].outstandingAmount)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchLoansAndGroups();
  }, []);

  useEffect(() => {
    fetchRepayments();
  }, [groupFilter]);

  // Selected loan details
  const activeSelectedLoan = loans.find((l) => l.id === selectedLoanId);

  // Auto populate and balance check
  const numPayAmount = Number(paymentAmount) || 0;
  const currentOutstanding = activeSelectedLoan?.outstandingAmount || 0;
  const isOverpayment = numPayAmount > currentOutstanding;
  const remainingAfterPayment = Math.max(0, currentOutstanding - numPayAmount);

  const handleRecordRepayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoanId || numPayAmount <= 0) {
      toastError('Please select a loan and enter a valid payment amount.');
      return;
    }

    if (isOverpayment) {
      toastError(
        `Repayment amount (${formatCurrency(numPayAmount)}) cannot exceed outstanding balance (${formatCurrency(
          currentOutstanding
        )}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<any>('/repayments', {
        loanId: selectedLoanId,
        amount: numPayAmount,
        paymentDate,
      });

      success(res.message || 'Repayment recorded successfully!');
      setIsModalOpen(false);
      fetchRepayments();
      fetchLoansAndGroups();
    } catch (err: any) {
      toastError(err.message || 'Failed to record repayment');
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
            Loan Repayments Ledger
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Log installments recovered, reduce loan balances, and auto-settle fully paid records.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ExportCsvButton
            filename="repayments_full_ledger"
            data={repayments.map((r) => ({
              'Repayment ID': r.repaymentCode,
              'Loan ID': r.loanCode,
              Member: r.memberName,
              Group: r.groupName,
              Date: r.paymentDate,
              Amount: r.amount,
              'Remaining Balance': r.remainingBalance,
              'Loan Status': r.status,
            }))}
          />
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Record Repayment</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-purple-600" />
            Filter by Group:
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
        </div>
        <span className="text-xs font-semibold text-slate-500">
          Total Repayments: <span className="font-bold text-slate-800">{repayments.length}</span>
        </span>
      </div>

      {/* Repayments Table (Requirement 19) */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3.5 px-6">Payment Date</th>
                  <th className="py-3.5 px-6">Repayment ID</th>
                  <th className="py-3.5 px-6">Loan ID</th>
                  <th className="py-3.5 px-6">Member</th>
                  <th className="py-3.5 px-6">Group</th>
                  <th className="py-3.5 px-6 text-right">Amount Paid</th>
                  <th className="py-3.5 px-6 text-right">Remaining Balance</th>
                  <th className="py-3.5 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {repayments.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-6 text-xs text-slate-500 whitespace-nowrap">{formatDate(r.paymentDate)}</td>
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-700">{r.repaymentCode}</td>
                    <td className="py-3.5 px-6 font-mono text-xs font-bold text-purple-700">
                      <Link to={`/loans/${r.loanId}`} className="hover:underline">
                        {r.loanCode}
                      </Link>
                    </td>
                    <td className="py-3.5 px-6 font-bold text-slate-800">
                      <Link to={`/members/${r.memberId}`} className="hover:text-purple-600">
                        {r.memberName}
                      </Link>
                    </td>
                    <td className="py-3.5 px-6 text-slate-600 text-xs">{r.groupName}</td>
                    <td className="py-3.5 px-6 text-right font-bold text-emerald-700 whitespace-nowrap">
                      {formatCurrency(r.amount)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-slate-800 whitespace-nowrap">
                      {formatCurrency(r.remainingBalance)}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <Badge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Repayment Modal (Requirement 20) */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Record Loan Repayment" maxWidth="lg">
        <form onSubmit={handleRecordRepayment} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Select Active Micro-Loan *
            </label>
            <select
              required
              value={selectedLoanId}
              onChange={(e) => {
                setSelectedLoanId(e.target.value);
                const l = loans.find((item) => item.id === e.target.value);
                if (l) setPaymentAmount(String(Math.min(2500, l.outstandingAmount)));
              }}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600 font-semibold"
            >
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.loanCode} - {l.memberName} ({l.groupName}) - Bal: {formatCurrency(l.outstandingAmount)}
                </option>
              ))}
            </select>
          </div>

          {/* Auto-populated details card */}
          {activeSelectedLoan && (
            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Borrower Member</span>
                  <span className="font-bold text-slate-800 text-sm">{activeSelectedLoan.memberName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Self-Help Group</span>
                  <span className="font-bold text-purple-700 text-sm">{activeSelectedLoan.groupName}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-purple-100/80 flex items-center justify-between">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Total Loan Payable</span>
                  <span className="font-bold text-slate-700">{formatCurrency(activeSelectedLoan.totalPayable)}</span>
                </div>
                <div className="text-right">
                  <span className="text-rose-600 block text-[10px] uppercase font-bold">Current Outstanding</span>
                  <span className="font-extrabold text-rose-700 text-base font-mono">
                    {formatCurrency(activeSelectedLoan.outstandingAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Payment Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                max={currentOutstanding}
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="2500"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:ring-2 focus:ring-purple-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600"
              />
            </div>
          </div>

          {/* Dynamic Balance Preview Box */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Remaining Balance After Payment:</span>
              <span className="font-extrabold font-mono text-purple-900 text-sm">
                {formatCurrency(remainingAfterPayment)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
              <span>Updated Loan Status:</span>
              <span className="font-bold text-slate-700">
                {remainingAfterPayment === 0 ? '✓ Fully Paid (Will be closed)' : 'Partially Paid'}
              </span>
            </div>
          </div>

          {isOverpayment && (
            <p className="text-xs font-bold text-rose-600">
              Repayment amount cannot be greater than outstanding balance of {formatCurrency(currentOutstanding)}.
            </p>
          )}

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
              disabled={submitting || isOverpayment || numPayAmount <= 0}
              className="px-5 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition-colors disabled:opacity-50"
            >
              {submitting ? 'Recording...' : 'Confirm Repayment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
