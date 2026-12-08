import React, { useEffect, useState } from 'react';
import {
  Users2,
  UserCheck,
  PiggyBank,
  Landmark,
  Clock,
  Coins,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { api } from '../api/client';
import { DashboardData } from '../types';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { SkeletonCard, SkeletonTable } from '../components/common/SkeletonLoader';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Link } from 'react-router-dom';

export const Dashboard: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get<DashboardData>('/dashboard');
        setData(res);
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-1/3 bg-slate-200 rounded-xl animate-pulse"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-slate-100 rounded-2xl animate-pulse"></div>
          <div className="h-80 bg-slate-100 rounded-2xl animate-pulse"></div>
        </div>
        <SkeletonTable rows={6} />
      </div>
    );
  }

  const cards = data?.cards;

  return (
    <div className="space-y-8 pb-10">
      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-brand-900 via-brand-800 to-purple-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-brand-950/10 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-brand-200 text-xs font-semibold mb-3 border border-white/10">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Empowering Women Through Transparent Savings & Micro-Credit</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-['Outfit']">
            Good morning, Admin
          </h1>
          <p className="mt-1 text-sm sm:text-base text-brand-100 max-w-2xl font-light">
            Here's an overview of your women's self-help groups, community savings, and active micro-loans.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <Link
            to="/savings"
            className="px-4 py-2.5 bg-white text-brand-900 hover:bg-brand-50 rounded-xl text-xs sm:text-sm font-bold shadow-md transition-all flex items-center gap-2"
          >
            <span>Record Savings</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
          <Link
            to="/loans"
            className="px-4 py-2.5 bg-brand-700/80 hover:bg-brand-700 text-white rounded-xl text-xs sm:text-sm font-semibold border border-white/10 backdrop-blur-sm transition-all"
          >
            Issue Loan
          </Link>
        </div>
      </div>

      {/* 6 Key Performance Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Total Groups"
          value={cards?.totalGroups || 0}
          subtitle="Active SHG Units"
          icon={Users2}
          colorScheme="purple"
        />
        <StatCard
          title="Total Members"
          value={cards?.totalMembers || 0}
          subtitle="Enrolled Women"
          icon={UserCheck}
          colorScheme="blue"
        />
        <StatCard
          title="Total Savings"
          value={formatCurrency(cards?.totalSavings)}
          subtitle="In Common Funds"
          icon={PiggyBank}
          colorScheme="emerald"
        />
        <StatCard
          title="Active Loans"
          value={cards?.activeLoans || 0}
          subtitle="Under Repayment"
          icon={Landmark}
          colorScheme="indigo"
        />
        <StatCard
          title="Outstanding Loans"
          value={formatCurrency(cards?.outstandingLoans)}
          subtitle="Pending Recovery"
          icon={Clock}
          colorScheme="amber"
        />
        <StatCard
          title="Interest Collected"
          value={formatCurrency(cards?.interestCollected)}
          subtitle="At 1% Rate"
          icon={Coins}
          colorScheme="rose"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Savings Chart */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-800">Monthly Savings Trend</h3>
              <p className="text-xs text-slate-500">Savings contributions collected across the last 6 months</p>
            </div>
            <span className="px-2.5 py-1 bg-purple-50 text-purple-700 text-xs font-semibold rounded-lg">
              Past 6 Months
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.charts.monthlySavings || []}>
                <defs>
                  <linearGradient id="savingsColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="shortMonth" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  tickFormatter={(val) => `₹${val / 1000}k`}
                />
                <Tooltip
                  formatter={(value: any) => [formatCurrency(Number(value)), 'Total Savings']}
                  labelFormatter={(label) => `Month: ${label}`}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#7c3aed"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#savingsColor)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Loans vs Repayments Chart */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-800">Loans vs Repayments</h3>
              <p className="text-xs text-slate-500">Comparison of capital disbursed vs recovered repayments</p>
            </div>
            <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-lg">
              Disbursements vs Recovery
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.charts.loansVsRepayments || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  tickFormatter={(val) => `₹${val / 1000}k`}
                />
                <Tooltip
                  formatter={(val: any) => formatCurrency(Number(val))}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0' }}
                />
                <Legend />
                <Bar dataKey="loansIssued" name="Loans Disbursed" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="repaymentsReceived" name="Repayments" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Group Savings Breakdown */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-base font-bold text-slate-800">Self-Help Group Comparison</h3>
            <p className="text-xs text-slate-500">Savings accumulated per group: Shakti, Jyothi, and Sneha</p>
          </div>
          <Link to="/groups" className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1">
            View All Groups &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data?.charts.groupSavings.map((group) => (
            <div
              key={group.groupId}
              className="p-5 rounded-2xl bg-gradient-to-br from-purple-50/50 to-slate-50 border border-purple-100/80 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 font-mono">
                    {group.groupCode}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">{group.membersCount} Members</span>
                </div>
                <h4 className="text-lg font-bold text-slate-800">{group.name}</h4>
              </div>
              <div className="mt-4 pt-3 border-t border-purple-100/60 flex items-baseline justify-between">
                <span className="text-xs text-slate-500 font-medium">Accumulated Fund</span>
                <span className="text-lg font-extrabold text-brand-900">{formatCurrency(group.totalSavings)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent 10 Transactions Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">Recent Financial Transactions</h3>
            <p className="text-xs text-slate-500">The latest 10 automated financial records in the ledger</p>
          </div>
          <Link
            to="/transactions"
            className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1 self-start sm:self-auto"
          >
            Explore Full Ledger &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                <th className="py-3.5 px-6">Date</th>
                <th className="py-3.5 px-6">Transaction ID</th>
                <th className="py-3.5 px-6">Member</th>
                <th className="py-3.5 px-6">Group</th>
                <th className="py-3.5 px-6">Type</th>
                <th className="py-3.5 px-6 text-right">Amount</th>
                <th className="py-3.5 px-6 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {data?.recentTransactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-6 text-slate-500 whitespace-nowrap text-xs">{formatDate(tx.date)}</td>
                  <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-600">{tx.transactionCode}</td>
                  <td className="py-3.5 px-6 font-medium text-slate-800">{tx.member}</td>
                  <td className="py-3.5 px-6 text-slate-600">{tx.group}</td>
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
    </div>
  );
};
