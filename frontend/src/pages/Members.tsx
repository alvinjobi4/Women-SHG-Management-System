import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Filter, Eye, Edit, UserX, Users } from 'lucide-react';
import { api } from '../api/client';
import { Member, Group } from '../types';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Badge } from '../components/common/Badge';
import { SkeletonTable } from '../components/common/SkeletonLoader';
import { EmptyState } from '../components/common/EmptyState';
import { ExportCsvButton } from '../components/common/ExportCsvButton';
import { formatCurrency, formatDate } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

export const Members: React.FC = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Add Member Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [groupId, setGroupId] = useState('');
  const [joinDate, setJoinDate] = useState(new Date().toISOString().split('T')[0]);
  const [monthlyContribution, setMonthlyContribution] = useState('1000');

  // Edit Member Modal State
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editGroupId, setEditGroupId] = useState('');
  const [editContribution, setEditContribution] = useState('');
  const [editStatus, setEditStatus] = useState('Active');

  // Deactivate Member Confirmation
  const [deactivatingMember, setDeactivatingMember] = useState<Member | null>(null);

  const { success, error: toastError } = useToast();

  const fetchMembersAndGroups = async () => {
    try {
      setLoading(true);
      const [membersRes, groupsRes] = await Promise.all([
        api.get<{ members: Member[] }>(
          `/members?search=${encodeURIComponent(search)}&groupId=${groupFilter}&status=${statusFilter}`
        ),
        api.get<{ groups: Group[] }>('/groups'),
      ]);
      setMembers(membersRes.members);
      setGroups(groupsRes.groups);
      if (groupsRes.groups.length > 0 && !groupId) {
        setGroupId(groupsRes.groups[0].id);
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to load member records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembersAndGroups();
  }, [groupFilter, statusFilter]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchMembersAndGroups();
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !groupId) {
      toastError('Please fill in required fields (Name, Phone, Group).');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/members', {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        groupId,
        joinDate,
        monthlyContribution: Number(monthlyContribution),
      });
      success(`Member "${name}" enrolled successfully!`);
      setIsAddModalOpen(false);
      setName('');
      setPhone('');
      setAddress('');
      fetchMembersAndGroups();
    } catch (err: any) {
      toastError(err.message || 'Failed to enroll member');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (member: Member) => {
    setEditingMember(member);
    setEditName(member.name);
    setEditPhone(member.phone);
    setEditAddress(member.address);
    setEditGroupId(member.groupId);
    setEditContribution(String(member.monthlyContribution));
    setEditStatus(member.status);
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;

    setSubmitting(true);
    try {
      await api.put(`/members/${editingMember.id}`, {
        name: editName.trim(),
        phone: editPhone.trim(),
        address: editAddress.trim(),
        groupId: editGroupId,
        monthlyContribution: Number(editContribution),
        status: editStatus,
      });
      success('Member profile updated successfully!');
      setEditingMember(null);
      fetchMembersAndGroups();
    } catch (err: any) {
      toastError(err.message || 'Failed to update member');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivatingMember) return;
    setSubmitting(true);
    try {
      await api.delete(`/members/${deactivatingMember.id}`);
      success(`Member "${deactivatingMember.name}" has been deactivated.`);
      setDeactivatingMember(null);
      fetchMembersAndGroups();
    } catch (err: any) {
      toastError(err.message || 'Failed to deactivate member');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
            Member Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage enrolled women across all self-help units, savings logs, and loan eligibility.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ExportCsvButton
            filename="shg_members_directory"
            data={members.map((m) => ({
              'Member ID': m.memberCode,
              Name: m.name,
              Group: m.group,
              Phone: m.phone,
              'Join Date': m.joinDate,
              'Total Savings': m.totalSavings,
              'Active Loan': m.activeLoan,
              'Outstanding Balance': m.outstanding,
              Status: m.status,
            }))}
          />
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-brand-600 to-purple-600 hover:from-brand-700 hover:to-purple-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Enroll Member</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center gap-4">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by member name, ID code, or phone number..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all"
          />
        </div>

        {/* Group Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-600 w-full md:w-44"
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.groupCode})
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-600 w-full md:w-36"
          >
            <option value="all">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Members Table */}
      {loading ? (
        <SkeletonTable rows={10} />
      ) : members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Members Found"
          description="Try adjusting your search criteria or enroll a new member into an SHG unit."
          actionText="Enroll New Member"
          onAction={() => setIsAddModalOpen(true)}
        />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/60">
                  <th className="py-3.5 px-6">Member ID</th>
                  <th className="py-3.5 px-6">Name</th>
                  <th className="py-3.5 px-6">Group</th>
                  <th className="py-3.5 px-6">Phone</th>
                  <th className="py-3.5 px-6">Join Date</th>
                  <th className="py-3.5 px-6 text-right">Total Savings</th>
                  <th className="py-3.5 px-6 text-center">Active Loan</th>
                  <th className="py-3.5 px-6 text-right">Outstanding</th>
                  <th className="py-3.5 px-6 text-center">Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-600">
                      {m.memberCode}
                    </td>
                    <td className="py-3.5 px-6 font-bold text-slate-800">
                      <Link to={`/members/${m.id}`} className="hover:text-purple-600 transition-colors">
                        {m.name}
                      </Link>
                    </td>
                    <td className="py-3.5 px-6 text-slate-600">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-xs font-medium border border-purple-100">
                        {m.group}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-slate-600 text-xs font-mono">{m.phone}</td>
                    <td className="py-3.5 px-6 text-slate-500 text-xs whitespace-nowrap">{formatDate(m.joinDate)}</td>
                    <td className="py-3.5 px-6 text-right font-bold text-emerald-700 whitespace-nowrap">
                      {formatCurrency(m.totalSavings)}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          m.activeLoan === 'Yes' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {m.activeLoan}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right font-bold text-rose-700 whitespace-nowrap">
                      {m.outstanding > 0 ? formatCurrency(m.outstanding) : '₹0'}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <Badge status={m.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/members/${m.id}`}
                          title="View Profile"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => openEditModal(m)}
                          title="Edit Details"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {m.status === 'Active' && (
                          <button
                            onClick={() => setDeactivatingMember(m)}
                            title="Deactivate Member"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <UserX className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Enroll New Member">
        <form onSubmit={handleCreateMember} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Anitha Joseph"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Member phone number"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Assign to Group *
              </label>
              <select
                required
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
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
                Join Date *
              </label>
              <input
                type="date"
                required
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Monthly Contribution Amount (₹)
            </label>
            <input
              type="number"
              min="100"
              step="50"
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              placeholder="1000"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Residential Address
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Locality, slum clearance quarters, or ward number..."
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md transition-colors disabled:opacity-50"
            >
              {submitting ? 'Enrolling...' : 'Enroll Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Member Modal */}
      {editingMember && (
        <Modal isOpen={!!editingMember} onClose={() => setEditingMember(null)} title="Edit Member Profile">
          <form onSubmit={handleUpdateMember} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Group</label>
                <select
                  value={editGroupId}
                  onChange={(e) => setEditGroupId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white font-semibold"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Monthly Contribution (₹)
              </label>
              <input
                type="number"
                value={editContribution}
                onChange={(e) => setEditContribution(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Address</label>
              <textarea
                rows={2}
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md transition-colors disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Update Details'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Deactivate Member Confirm Dialog */}
      {deactivatingMember && (
        <ConfirmDialog
          isOpen={!!deactivatingMember}
          onClose={() => setDeactivatingMember(null)}
          onConfirm={handleDeactivate}
          title="Deactivate Member"
          message={`Are you sure you want to change ${deactivatingMember.name}'s status to Inactive? Members with active loans cannot be deactivated until outstanding balances are cleared.`}
          confirmText="Yes, Deactivate"
          variant="danger"
          isLoading={submitting}
        />
      )}
    </div>
  );
};
