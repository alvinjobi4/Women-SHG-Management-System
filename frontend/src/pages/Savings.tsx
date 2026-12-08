import React, { useEffect, useState } from 'react';
import {
  PiggyBank,
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Check,
  XCircle,
  Coins,
} from 'lucide-react';
import { api } from '../api/client';
import { SavingsItem, MonthlyTrackingMember, Group, Member } from '../types';
import { StatCard } from '../components/common/StatCard';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const Savings: React.FC = () => {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const [currentYear, currentMonth] = today.split('-').map(Number);
  const years = Array.from({ length: Math.max(3, currentYear - 2024 + 1) }, (_, index) => currentYear - index);
  const [savingsList, setSavingsList] = useState<SavingsItem[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  // Tracking Matrix State
  const [trackingMonth, setTrackingMonth] = useState(currentMonth);
  const [trackingYear, setTrackingYear] = useState(currentYear);
  const [trackingGroup, setTrackingGroup] = useState<string>('all');
  const [trackingData, setTrackingData] = useState<{
    totalExpected: number;
    totalCollected: number;
    paidCount: number;
    pendingCount: number;
    members: MonthlyTrackingMember[];
  } | null>(null);

  // Filter for historical table
  const [historyGroup, setHistoryGroup] = useState('all');

  // Active View Tab: 'tracking' or 'history'
  const [activeTab, setActiveTab] = useState<'tracking' | 'history'>('tracking');

  // Record Contribution Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [contribMonth, setContribMonth] = useState(String(currentMonth));
  const [contribYear, setContribYear] = useState(String(currentYear));
  const [contribAmount, setContribAmount] = useState('1000');
  const [contribDate, setContribDate] = useState(today);

  const { success, error: toastError } = useToast();

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sumRes, groupsRes, membersRes] = await Promise.all([
        api.get<any>('/savings/summary'),
        api.get<{ groups: Group[] }>('/groups'),
        api.get<{ members: Member[] }>('/members'),
      ]);

      setSummary(sumRes.summary);
      setGroups(groupsRes.groups);
      setMembers(membersRes.members);

      if (groupsRes.groups.length > 0 && !selectedGroupId) {
        setSelectedGroupId(groupsRes.groups[0].id);
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to load savings data');
    } finally {
      setLoading(false);
    }
  };

  const fetchTracking = async () => {
    try {
      const res = await api.get<any>(
        `/savings/tracking?month=${trackingMonth}&year=${trackingYear}&groupId=${trackingGroup}`
      );
      setTrackingData(res);
    } catch (err: any) {
      console.error('Failed to load tracking matrix:', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await api.get<{ savings: SavingsItem[] }>(`/savings?groupId=${historyGroup}`);
      setSavingsList(res.savings);
    } catch (err: any) {
      console.error('Failed to load savings history:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    fetchTracking();
  }, [trackingMonth, trackingYear, trackingGroup]);

  useEffect(() => {
    fetchHistory();
  }, [historyGroup]);

  // Update filtered members list when group changes in modal
  const modalMembers = members.filter((m) => m.groupId === selectedGroupId && m.status === 'Active');

  useEffect(() => {
    if (modalMembers.length > 0 && (!selectedMemberId || !modalMembers.some((m) => m.id === selectedMemberId))) {
      setSelectedMemberId(modalMembers[0].id);
      setContribAmount(String(modalMembers[0].monthlyContribution || 1000));
    }
  }, [selectedGroupId, members]);

  // Open modal with pre-selected member
  const handlePayForMember = (member: MonthlyTrackingMember) => {
    setSelectedGroupId(member.groupId);
    setSelectedMemberId(member.memberId);
    setContribMonth(String(trackingMonth));
    setContribYear(String(trackingYear));
    setContribAmount(String(member.expectedAmount));
    setIsModalOpen(true);
  };

  const handleRecordContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || !selectedMemberId || !contribAmount) {
      toastError('Please select a member and enter an amount.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<any>('/savings', {
        groupId: selectedGroupId,
        memberId: selectedMemberId,
        month: Number(contribMonth),
        year: Number(contribYear),
        amount: Number(contribAmount),
        date: contribDate,
      });

      success(res.message || 'Contribution recorded successfully!');
      setIsModalOpen(false);
      fetchData();
      fetchTracking();
      fetchHistory();
    } catch (err: any) {
      toastError(err.message || 'Failed to record contribution');
    } finally {
      setSubmitting(false);
    }
  };

  const monthOptions = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
            Savings Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monitor monthly member contributions, track compliance, and manage the central savings fund.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-brand-600 to-purple-600 hover:from-brand-700 hover:to-purple-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Record Contribution</span>
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Savings"
          value={formatCurrency(summary?.totalSavings)}
          subtitle="Total common fund accumulated"
          icon={PiggyBank}
          colorScheme="purple"
        />
        <StatCard
          title="This Month's Savings"
          value={formatCurrency(summary?.thisMonthSavings)}
          subtitle="Collections in current month"
          icon={Coins}
          colorScheme="emerald"
        />
        <StatCard
          title="Contributions Received"
          value={summary?.contributionsReceived || 0}
          subtitle="Paid members this month"
          icon={CheckCircle2}
          colorScheme="blue"
        />
        <StatCard
          title="Pending Contributions"
          value={summary?.pendingContributions || 0}
          subtitle="Awaiting monthly collection"
          icon={Clock}
          colorScheme="amber"
        />
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('tracking')}
            className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'tracking'
                ? 'border-purple-600 text-purple-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Monthly Contribution Tracking Grid</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'history'
                ? 'border-purple-600 text-purple-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <PiggyBank className="w-4 h-4" />
            <span>Historical Savings Register</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Monthly Contribution Tracking Matrix (Requirement 13) */}
      {activeTab === 'tracking' && (
        <div className="space-y-4">
          {/* Tracking Matrix Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-purple-600" />
                Select Period:
              </span>

              {/* Month Selector */}
              <select
                value={trackingMonth}
                onChange={(e) => setTrackingMonth(Number(e.target.value))}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-purple-600"
              >
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              {/* Year Selector */}
              <select
                value={trackingYear}
                onChange={(e) => setTrackingYear(Number(e.target.value))}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-purple-600 font-mono"
              >
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>

              {/* Group Filter */}
              <select
                value={trackingGroup}
                onChange={(e) => setTrackingGroup(e.target.value)}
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

            {/* Matrix Status Highlights */}
            {trackingData && (
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5 text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>Paid: {trackingData.paidCount}</span>
                </div>
                <div className="flex items-center gap-1.5 text-amber-700">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  <span>Pending: {trackingData.pendingCount}</span>
                </div>
                <div className="text-slate-600 border-l border-slate-200 pl-3">
                  Collected: <span className="font-bold text-slate-900">{formatCurrency(trackingData.totalCollected)}</span> / {formatCurrency(trackingData.totalExpected)}
                </div>
              </div>
            )}
          </div>

          {/* Matrix Grid Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">
                Contribution Status for {monthOptions.find((m) => m.value === trackingMonth)?.label} {trackingYear}
              </h3>
              <ExportCsvButton
                filename={`contributions_${monthOptions.find((m) => m.value === trackingMonth)?.label}_${trackingYear}`}
                data={
                  trackingData?.members.map((m) => ({
                    'Member Code': m.memberCode,
                    Member: m.memberName,
                    Group: m.groupName,
                    Expected: m.expectedAmount,
                    Paid: m.paidAmount,
                    Status: m.status,
                    'Payment Date': m.paymentDate || 'N/A',
                  })) || []
                }
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                    <th className="py-3 px-6">Member</th>
                    <th className="py-3 px-6">Group</th>
                    <th className="py-3 px-6 text-right">Expected</th>
                    <th className="py-3 px-6 text-center">Status</th>
                    <th className="py-3 px-6 text-right">Paid Date</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {trackingData?.members.map((mem) => (
                    <tr key={mem.memberId} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-6">
                        <p className="font-bold text-slate-800">{mem.memberName}</p>
                        <p className="text-[11px] font-mono text-slate-400">{mem.memberCode}</p>
                      </td>
                      <td className="py-3.5 px-6">
                        <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-xs font-medium">
                          {mem.groupName}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right font-medium text-slate-700">
                        {formatCurrency(mem.expectedAmount)}
                      </td>
                      <td className="py-3.5 px-6 text-center">
                        {mem.status === 'Paid' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Check className="w-3.5 h-3.5" />
                            <span>Paid ({formatCurrency(mem.paidAmount)})</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Pending</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right text-xs text-slate-500 whitespace-nowrap">
                        {mem.paymentDate ? formatDate(mem.paymentDate) : '—'}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {mem.status === 'Pending' ? (
                          <button
                            onClick={() => handlePayForMember(mem)}
                            className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
                          >
                            Record Pay
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-emerald-600">Complete</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Historical Savings Register */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700">Filter by Group:</span>
              <select
                value={historyGroup}
                onChange={(e) => setHistoryGroup(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
              >
                <option value="all">All Groups</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <ExportCsvButton
              filename="savings_full_history"
              data={savingsList.map((s) => ({
                Date: s.date,
                Member: s.memberName,
                Group: s.groupName,
                Month: s.month,
                Amount: s.amount,
                Status: s.status,
              }))}
            />
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                    <th className="py-3 px-6">Payment Date</th>
                    <th className="py-3 px-6">Member</th>
                    <th className="py-3 px-6">Group</th>
                    <th className="py-3 px-6">Contribution Month</th>
                    <th className="py-3 px-6 text-right">Amount</th>
                    <th className="py-3 px-6 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {savingsList.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-6 text-xs text-slate-500">{formatDate(s.date)}</td>
                      <td className="py-3.5 px-6 font-bold text-slate-800">{s.memberName}</td>
                      <td className="py-3.5 px-6 text-slate-600">{s.groupName}</td>
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-700">{s.month}</td>
                      <td className="py-3.5 px-6 text-right font-bold text-emerald-700 whitespace-nowrap">
                        {formatCurrency(s.amount)}
                      </td>
                      <td className="py-3.5 px-6 text-center">
                        <Badge status={s.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Record Contribution Modal (Requirement 12) */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Record Monthly Savings Contribution">
        <form onSubmit={handleRecordContribution} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Select Group *
              </label>
              <select
                required
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-semibold"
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
                Select Member *
              </label>
              <select
                required
                value={selectedMemberId}
                onChange={(e) => {
                  setSelectedMemberId(e.target.value);
                  const mem = modalMembers.find((m) => m.id === e.target.value);
                  if (mem) setContribAmount(String(mem.monthlyContribution || 1000));
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-semibold"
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
                Contribution Month *
              </label>
              <select
                value={contribMonth}
                onChange={(e) => setContribMonth(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-semibold"
              >
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Year *</label>
              <select
                value={contribYear}
                onChange={(e) => setContribYear(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-mono"
              >
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-bold text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Payment Deposit Date *
            </label>
            <input
              type="date"
              required
              value={contribDate}
              onChange={(e) => setContribDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
            />
          </div>

          <div className="p-3 bg-purple-50 rounded-xl border border-purple-100 text-xs text-purple-900 space-y-1">
            <p className="font-bold">Business Rule Assurance:</p>
            <p className="text-purple-700 text-[11px]">
              This submission automatically updates member savings, group savings, dashboard KPIs, and generates an
              audit trail transaction. Duplicate contributions for the same member in the same month will be rejected.
            </p>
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
              disabled={submitting}
              className="px-5 py-2 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md transition-colors disabled:opacity-50"
            >
              {submitting ? 'Recording...' : 'Confirm Contribution'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
