import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users2, ShieldCheck, ArrowRight, Wallet } from 'lucide-react';
import { api } from '../api/client';
import { Group } from '../types';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { SkeletonTable } from '../components/common/SkeletonLoader';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const Groups: React.FC = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Add group form state
  const [name, setName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [formationDate, setFormationDate] = useState(new Date().toISOString().split('T')[0]);
  const [monthlyContribution, setMonthlyContribution] = useState('1000');
  const [bankReference, setBankReference] = useState('');
  const [description, setDescription] = useState('');

  const { success, error: toastError } = useToast();

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ groups: Group[] }>('/groups');
      setGroups(res.groups);
    } catch (err: any) {
      toastError(err.message || 'Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !groupCode.trim() || !monthlyContribution) {
      toastError('Please fill in all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/groups', {
        name: name.trim(),
        groupCode: groupCode.trim().toUpperCase(),
        formationDate,
        monthlyContribution: Number(monthlyContribution),
        bankReference: bankReference.trim() || 'SHG-ACC-XXXX',
        description: description.trim(),
      });
      success(`Group "${name}" registered successfully!`);
      setIsModalOpen(false);
      // Reset form
      setName('');
      setGroupCode('');
      setDescription('');
      setBankReference('');
      fetchGroups();
    } catch (err: any) {
      toastError(err.message || 'Failed to create group');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
            Self-Help Groups
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Oversee women's collective savings units, bank accounts, and lending funds.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ExportCsvButton
            filename="women_shg_groups_directory"
            data={groups.map((g) => ({
              'Group Code': g.groupCode,
              'Group Name': g.name,
              'Members Count': g.memberCount,
              'Total Savings': g.totalSavings,
              'Active Loans': g.activeLoans,
              'Outstanding Balance': g.outstandingLoans,
              'Available Fund': g.availableFund,
              'Monthly Contribution': g.monthlyContribution,
              Status: g.status,
            }))}
          />
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-brand-600 to-purple-600 hover:from-brand-700 hover:to-purple-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Group</span>
          </button>
        </div>
      </div>

      {/* Group Cards Grid */}
      {loading ? (
        <SkeletonTable rows={4} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {groups.map((group) => (
            <div
              key={group.id}
              className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between mb-4">
                  <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 text-xs font-bold font-mono border border-purple-100">
                    {group.groupCode}
                  </span>
                  <Badge status={group.status} />
                </div>

                <h3 className="text-xl font-bold text-slate-800 tracking-tight">{group.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                  {group.description || 'Micro-savings collective empowerment unit.'}
                </p>

                {/* Bank Reference & Formation */}
                <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Members Enrolled:</span>
                    <span className="font-semibold text-slate-700 flex items-center gap-1">
                      <Users2 className="w-3.5 h-3.5 text-purple-600" />
                      {group.memberCount} Women
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Monthly Contribution:</span>
                    <span className="font-semibold text-slate-700">{formatCurrency(group.monthlyContribution)}/mo</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Bank Ref (Masked):</span>
                    <span className="font-mono text-slate-500">{group.bankReference}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Formed On:</span>
                    <span>{formatDate(group.formationDate)}</span>
                  </div>
                </div>

                {/* Financial Ledger Box */}
                <div className="mt-5 p-4 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-purple-800 font-medium">Total Group Savings:</span>
                    <span className="font-bold text-purple-950">{formatCurrency(group.totalSavings)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-purple-800 font-medium">Active Loans:</span>
                    <span className="font-semibold text-purple-900">{group.activeLoans} loans</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-purple-800 font-medium">Outstanding Balance:</span>
                    <span className="font-bold text-rose-700">{formatCurrency(group.outstandingLoans)}</span>
                  </div>
                  <div className="pt-2 border-t border-purple-200/60 flex items-center justify-between">
                    <span className="text-purple-900 font-bold flex items-center gap-1">
                      <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                      Available Fund:
                    </span>
                    <span className="text-sm font-extrabold text-emerald-700 font-mono">
                      {formatCurrency(group.availableFund)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100">
                <Link
                  to={`/groups/${group.id}`}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-purple-50 text-purple-700 hover:text-purple-800 text-xs font-bold transition-all flex items-center justify-center gap-2 border border-slate-200 hover:border-purple-200"
                >
                  <span>View Group Ledger</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Group Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Register New Self-Help Group">
        <form onSubmit={handleCreateGroup} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Group Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Pragathi"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Group Code *
              </label>
              <input
                type="text"
                required
                value={groupCode}
                onChange={(e) => setGroupCode(e.target.value)}
                placeholder="e.g., SHG-004"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm uppercase font-mono focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Formation Date *
              </label>
              <input
                type="date"
                required
                value={formationDate}
                onChange={(e) => setFormationDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Monthly Contribution (₹) *
              </label>
              <input
                type="number"
                required
                min="100"
                step="50"
                value={monthlyContribution}
                onChange={(e) => setMonthlyContribution(e.target.value)}
                placeholder="1000"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Bank Reference (Masked Fictional Ref)
            </label>
            <input
              type="text"
              value={bankReference}
              onChange={(e) => setBankReference(e.target.value)}
              placeholder="e.g., SBI-XXXX-9128"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-mono"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              For student/demonstration safety, real bank account numbers are never collected.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Description / Focus Area
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Community focus, livelihood initiatives (tailoring, food goods, etc.)..."
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
            />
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
              {submitting ? 'Creating Group...' : 'Save Group'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
