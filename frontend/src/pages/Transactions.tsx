import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Filter, Calendar, Search } from 'lucide-react';
import { api } from '../api/client';
import { TransactionItem, Group, Member } from '../types';
import { Badge } from '../components/common/Badge';
import { SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const Transactions: React.FC = () => {
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [groupFilter, setGroupFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { error: toastError } = useToast();

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (groupFilter !== 'all') params.append('groupId', groupFilter);
      if (memberFilter !== 'all') params.append('memberId', memberFilter);
      if (typeFilter !== 'all') params.append('type', typeFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const res = await api.get<{ transactions: TransactionItem[] }>(
        `/transactions?${params.toString()}`
      );
      setTransactions(res.transactions);
    } catch (err: any) {
      toastError(err.message || 'Failed to retrieve transactions');
    } finally {
      setLoading(false);
    }
  };

  const fetchFilterOptions = async () => {
    try {
      const [groupsRes, membersRes] = await Promise.all([
        api.get<{ groups: Group[] }>('/groups'),
        api.get<{ members: Member[] }>('/members'),
      ]);
      setGroups(groupsRes.groups);
      setMembers(membersRes.members);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchFilterOptions();
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [groupFilter, memberFilter, typeFilter, startDate, endDate]);

  const resetFilters = () => {
    setGroupFilter('all');
    setMemberFilter('all');
    setTypeFilter('all');
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
            Financial Transactions
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Full audit log of all savings deposits, loan disbursements, repayments, and interest.
          </p>
        </div>
        <ExportCsvButton
          filename="transactions_audit_log"
          data={transactions.map((tx) => ({
            'Transaction Code': tx.transactionCode,
            Date: tx.date,
            Member: tx.memberName,
            Group: tx.groupName,
            Type: tx.type,
            Amount: tx.amount,
            Reference: tx.referenceId || 'N/A',
            Status: tx.status,
          }))}
        />
      </div>

      {/* Multidimensional Filter Panel (Requirement 21) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Filter className="w-4 h-4 text-purple-600" />
            <span>Filter Transaction Records</span>
          </div>
          {(groupFilter !== 'all' || memberFilter !== 'all' || typeFilter !== 'all' || startDate || endDate) && (
            <button
              onClick={resetFilters}
              className="text-xs text-purple-600 hover:text-purple-800 font-semibold"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Group Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Group</label>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-purple-600"
            >
              <option value="all">All Groups</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          {/* Member Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Member</label>
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-purple-600"
            >
              <option value="all">All Members</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Type</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-purple-600"
            >
              <option value="all">All Types</option>
              <option value="Savings">Savings</option>
              <option value="Loan Disbursement">Loan Disbursement</option>
              <option value="Loan Repayment">Loan Repayment</option>
              <option value="Interest">Interest</option>
            </select>
          </div>

          {/* Start Date */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:ring-2 focus:ring-purple-600"
            />
          </div>

          {/* End Date */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:ring-2 focus:ring-purple-600"
            />
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      {loading ? (
        <SkeletonTable rows={10} />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3.5 px-6">Date & Time</th>
                  <th className="py-3.5 px-6">Tx Code</th>
                  <th className="py-3.5 px-6">Member</th>
                  <th className="py-3.5 px-6">Group</th>
                  <th className="py-3.5 px-6">Type</th>
                  <th className="py-3.5 px-6 text-right">Amount</th>
                  <th className="py-3.5 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-6 text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(tx.date)}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-700">
                      {tx.transactionCode}
                    </td>
                    <td className="py-3.5 px-6 font-medium text-slate-800">
                      {tx.memberName}
                      {tx.memberCode && (
                        <span className="block text-[10px] text-slate-400 font-mono">{tx.memberCode}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-slate-600 text-xs">{tx.groupName}</td>
                    <td className="py-3.5 px-6">
                      <Badge status={tx.type} />
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-slate-800 whitespace-nowrap">
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3.5 px-6 text-center">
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
