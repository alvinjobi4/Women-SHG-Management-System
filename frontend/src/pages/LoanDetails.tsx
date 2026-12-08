import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Landmark,
  ArrowLeft,
  Calendar,
  User,
  Percent,
  Coins,
  Clock,
  CheckCircle2,
  Receipt,
  Plus,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { SkeletonCard, SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const LoanDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [loan, setLoan] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Quick Repayment Modal State
  const [isRepayModalOpen, setIsRepayModalOpen] = useState(false);
  const [repayAmount, setRepayAmount] = useState('2500');
  const [repayDate, setRepayDate] = useState(new Date().toISOString().split('T')[0]);
  const [submittingRepay, setSubmittingRepay] = useState(false);

  const { success, error: toastError } = useToast();

  const fetchLoan = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ loan: any }>(`/loans/${id}`);
      setLoan(res.loan);
      if (res.loan && res.loan.outstandingAmount > 0) {
        setRepayAmount(String(Math.min(2500, res.loan.outstandingAmount)));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchLoan();
  }, [id]);

  const handleRecordRepayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(repayAmount);
    if (!amount || amount <= 0) {
      toastError('Please enter a valid repayment amount.');
      return;
    }

    if (amount > loan.outstandingAmount) {
      toastError(`Repayment amount cannot exceed remaining balance of ${formatCurrency(loan.outstandingAmount)}.`);
      return;
    }

    setSubmittingRepay(true);
    try {
      const res = await api.post<any>('/repayments', {
        loanId: loan.id,
        amount,
        paymentDate: repayDate,
      });
      success(res.message || 'Repayment recorded successfully!');
      setIsRepayModalOpen(false);
      fetchLoan();
    } catch (err: any) {
      toastError(err.message || 'Failed to record repayment');
    } finally {
      setSubmittingRepay(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 bg-slate-200 rounded-2xl animate-pulse"></div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
        <SkeletonTable rows={4} />
      </div>
    );
  }

  if (!loan) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">Loan record not found.</p>
        <Link to="/loans" className="mt-4 inline-block text-purple-600 font-bold">
          &larr; Back to Micro-Loans
        </Link>
      </div>
    );
  }

  const { progress } = loan;

  return (
    <div className="space-y-6 pb-12">
      {/* Back link */}
      <div>
        <Link
          to="/loans"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-purple-600 transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Micro-Loans</span>
        </Link>

        {/* Loan Header Card */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xl flex-shrink-0 shadow-inner">
              <Landmark className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit'] font-mono">
                  {loan.loanCode}
                </h1>
                <Badge status={loan.status} />
              </div>
              <p className="text-xs text-slate-600 mt-1 font-semibold">
                Borrower:{' '}
                <Link to={`/members/${loan.memberId}`} className="text-purple-700 hover:underline">
                  {loan.memberName}
                </Link>{' '}
                • Group: <span className="font-bold text-slate-800">{loan.groupName}</span>
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Disbursed: {formatDate(loan.loanDate)}
                </span>
                <span>Purpose: {loan.purpose}</span>
                <span>Duration: {loan.repaymentDuration} Months</span>
              </div>
            </div>
          </div>

          {loan.outstandingAmount > 0 && (
            <button
              onClick={() => setIsRepayModalOpen(true)}
              className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all flex items-center gap-2 self-start md:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Record Repayment</span>
            </button>
          )}
        </div>
      </div>

      {/* REPAYMENT PROGRESS SECTION (Requirement 18) */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-800">Repayment Progress</h3>
            <p className="text-xs text-slate-500">Tracking recovery toward full loan settlement</p>
          </div>
          <span className="text-sm font-extrabold text-purple-700 font-mono">
            {progress.percentage}% Cleared
          </span>
        </div>

        {/* Visual Progress Bar */}
        <div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden p-0.5 border border-slate-200">
          <div
            className="bg-gradient-to-r from-brand-600 via-purple-500 to-emerald-500 h-full rounded-full transition-all duration-500 shadow-sm"
            style={{ width: `${progress.percentage}%` }}
          />
        </div>

        {/* 3 Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Payable</p>
            <p className="text-xl font-bold text-slate-800 mt-1">{formatCurrency(progress.totalPayable)}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
              Principal {formatCurrency(loan.principalAmount)} + 1% Interest {formatCurrency(loan.interestAmount)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
            <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Paid Amount</p>
            <p className="text-xl font-bold text-emerald-800 mt-1">{formatCurrency(progress.amountRepaid)}</p>
            <p className="text-[11px] text-emerald-600 mt-0.5">{loan.repayments.length} installments received</p>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100">
            <p className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">Remaining Outstanding</p>
            <p className="text-xl font-bold text-rose-800 mt-1">{formatCurrency(progress.outstandingAmount)}</p>
            <p className="text-[11px] text-rose-600 mt-0.5">
              {loan.status === 'Fully Paid' ? 'Fully settled' : 'Due for collection'}
            </p>
          </div>
        </div>
      </div>

      {/* Repayment History Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
        <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Installments & Repayment Ledger</h3>
            <p className="text-xs text-slate-500">Every repayment credited against this micro-loan</p>
          </div>
          <ExportCsvButton
            filename={`${loan.loanCode}_repayment_history`}
            data={loan.repayments.map((r: any) => ({
              Date: r.paymentDate,
              'Repayment ID': r.repaymentCode,
              Amount: r.amount,
            }))}
          />
        </div>

        {loan.repayments.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            No repayments have been recorded for this loan yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3 px-6">Payment Date</th>
                  <th className="py-3 px-6">Repayment ID</th>
                  <th className="py-3 px-6 text-right">Amount Repaid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loan.repayments.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 text-slate-500 text-xs">{formatDate(r.paymentDate)}</td>
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-700">{r.repaymentCode}</td>
                    <td className="py-3.5 px-6 text-right font-bold text-emerald-700 whitespace-nowrap">
                      {formatCurrency(r.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Record Repayment Modal */}
      <Modal isOpen={isRepayModalOpen} onClose={() => setIsRepayModalOpen(false)} title="Record Loan Repayment">
        <form onSubmit={handleRecordRepayment} className="space-y-4">
          <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100 space-y-1 text-xs">
            <p className="font-bold text-purple-950">Loan Reference: {loan.loanCode}</p>
            <p className="text-purple-700">Borrower: {loan.memberName} ({loan.groupName})</p>
            <p className="text-purple-800 font-semibold pt-1">
              Outstanding Balance: <span className="font-bold text-rose-700">{formatCurrency(loan.outstandingAmount)}</span>
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Repayment Amount (₹) *
            </label>
            <input
              type="number"
              required
              min="0.01"
              max={loan.outstandingAmount}
              step="0.01"
              value={repayAmount}
              onChange={(e) => setRepayAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:ring-2 focus:ring-purple-600 font-mono"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Maximum allowable payment is remaining balance: {formatCurrency(loan.outstandingAmount)}
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Payment Date *
            </label>
            <input
              type="date"
              required
              value={repayDate}
              onChange={(e) => setRepayDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsRepayModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingRepay}
              className="px-5 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition-colors disabled:opacity-50"
            >
              {submittingRepay ? 'Recording...' : 'Confirm Repayment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
