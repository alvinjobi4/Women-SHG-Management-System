import { FormEvent, useEffect, useState } from 'react';
import { api } from '../api/client';
import { formatCurrency } from '../utils/formatters';

const kinds = { SAVINGS: 'Savings contribution', LOAN: 'Loan request', REPAYMENT: 'Loan repayment' };
const statuses = { PENDING: 'Pending review', APPROVED: 'Awaiting disbursement', POSTED: 'Posted', DISBURSED: 'Disbursed', REJECTED: 'Rejected' };
const actions: Record<string, string> = {
  SUBMITTED: 'Submitted', APPROVED: 'Approved', APPROVE: 'Approved', POSTED: 'Posted',
  VERIFY_RECEIPT: 'Receipt verified', DISBURSE: 'Disbursed', REJECT: 'Rejected',
  MEMBER_ACCOUNT_CREATE: 'Member login created', MEMBER_ACCOUNT_UPDATE: 'Member login updated',
  RECORD_SAVINGS: 'Manual savings entry', RECORD_REPAYMENT: 'Manual repayment',
  RECORD_DISBURSEMENT: 'Manual disbursement', UPDATE_SETTINGS: 'Settings updated', UPDATE_ADMIN_PROFILE: 'Administrator profile updated',
};
type Kind = keyof typeof kinds;
type Status = keyof typeof statuses;
type Action = 'VERIFY_RECEIPT' | 'APPROVE' | 'DISBURSE' | 'REJECT';
type Tab = 'requests' | 'member-accounts' | 'notifications' | 'audit';
type Page<T> = { items: T[]; hasMore: boolean };
type RequestRow = {
  id: string; kind: Kind; status: Status; amountPaise: number; createdAt: string;
  member: { name: string; memberCode: string }; group: { name: string };
  receiptMime: string | null; receiptVerifiedAt: string | null; rejectionReason: string | null;
  month: number | null; year: number | null; paymentDate: string | null; paymentReference: string | null;
  purpose: string | null; durationMonths: number | null; interestRate: number | null; interestPaise: number | null;
  loan: { loanCode: string; outstandingAmount: number } | null;
};
type MemberAccount = {
  id: string; name: string; memberCode: string; status: string; group: { name: string; status: string };
  account: { email: string; enabled: boolean } | null;
};
type Notification = { id: string; requestId: string; kind: Kind; event: string; readAt: string | null; createdAt: string };
type AuditEntry = { id: string; actorName: string; action: string; targetId: string; detail: string | null; createdAt: string };
type Row = RequestRow | MemberAccount | Notification | AuditEntry;

const tabs: Record<Tab, string> = {
  requests: 'Requests', 'member-accounts': 'Member accounts', notifications: 'Notifications', audit: 'Audit log',
};
const button = 'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50';
const primary = 'rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50';
const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const card = 'rounded-xl border border-slate-200 bg-white p-4 sm:p-5';
const dateTime = (value: string) => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
const money = (amount: number) => formatCurrency(amount / 100);
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong.';

function ReviewCard({ row, changed }: { row: RequestRow; changed: () => void }) {
  const [receipt, setReceipt] = useState('');
  const [reason, setReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [confirmDisbursement, setConfirmDisbursement] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await task(); } catch (failure) { setError(errorText(failure)); } finally { setBusy(false); }
  };
  const decide = (action: Action) => void run(async () => {
    await api.post(`/admin/requests/${row.id}/decision`, action === 'REJECT' ? { action, reason } : { action });
    setReason('');
    setRejecting(false);
    setConfirmDisbursement(false);
    changed();
  });
  const pending = row.status === 'PENDING';
  const approved = row.status === 'APPROVED';

  return (
    <article className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{kinds[row.kind]} · {money(row.amountPaise)}</h3>
          <p className="text-sm text-slate-700">{row.member.name} · {row.member.memberCode} · {row.group.name}</p>
          <p className="mt-1 text-xs text-slate-600">{dateTime(row.createdAt)}</p>
        </div>
        <span className="rounded-full bg-purple-50 px-3 py-1 text-sm font-semibold text-purple-900">{statuses[row.status]}</span>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {row.month && <div><dt className="font-semibold">Contribution month</dt><dd>{row.month}/{row.year}</dd></div>}
        {row.paymentDate && <div><dt className="font-semibold">Payment date</dt><dd>{row.paymentDate.slice(0, 10)}</dd></div>}
        {row.paymentReference && <div><dt className="font-semibold">Payment reference</dt><dd className="break-all">{row.paymentReference}</dd></div>}
        {row.purpose && <div><dt className="font-semibold">Purpose</dt><dd className="break-words">{row.purpose}</dd></div>}
        {row.durationMonths && <div><dt className="font-semibold">Repayment term</dt><dd>{row.durationMonths} months</dd></div>}
        {row.interestPaise !== null && <div><dt className="font-semibold">Approved terms</dt><dd>{row.interestRate}% flat interest · {money(row.amountPaise + row.interestPaise)} total payable</dd></div>}
        {row.loan && <div><dt className="font-semibold">Loan and current balance</dt><dd className="break-all">{row.loan.loanCode} · {money(row.loan.outstandingAmount)}</dd></div>}
        {row.receiptVerifiedAt && <div><dt className="font-semibold">Receipt verified</dt><dd>{dateTime(row.receiptVerifiedAt)}</dd></div>}
        {row.rejectionReason && <div><dt className="font-semibold">Rejection reason</dt><dd className="break-words">{row.rejectionReason}</dd></div>}
      </dl>
      {receipt && <img className="mt-4 h-auto max-w-full rounded-md border" src={receipt} alt="Payment receipt submitted by the member" />}
      <div className="mt-4 flex flex-wrap gap-2">
        {row.receiptMime && <button type="button" className={button} disabled={busy} onClick={() => {
          if (receipt) { setReceipt(''); return; }
          void run(async () => {
            const file = await api.get<{ mime: string; base64: string }>(`/admin/requests/${row.id}/receipt`);
            setReceipt(`data:${file.mime};base64,${file.base64}`);
          });
        }}>{receipt ? 'Hide receipt' : 'View receipt'}</button>}
        {pending && row.receiptMime && !row.receiptVerifiedAt &&
          <button type="button" className={button} disabled={!receipt || busy} onClick={() => decide('VERIFY_RECEIPT')}>Verify receipt</button>}
        {pending && <button type="button" className={primary} disabled={busy || (row.kind !== 'LOAN' && !row.receiptVerifiedAt)}
          onClick={() => decide('APPROVE')}>{row.kind === 'LOAN' ? 'Approve loan' : 'Approve and post payment'}</button>}
        {approved && <button type="button" className={primary} disabled={busy} onClick={() => setConfirmDisbursement(true)}>Record disbursement</button>}
        {(pending || approved) && <button type="button" className={button} disabled={busy} onClick={() => setRejecting(!rejecting)}>
          {rejecting ? 'Cancel rejection' : 'Reject request'}
        </button>}
      </div>
      {confirmDisbursement && approved && (
        <div className="mt-4 rounded-lg bg-purple-50 p-3">
          <p className="mb-2 text-sm">Confirm that {money(row.amountPaise)} has been handed over or transferred to {row.member.name}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={busy} onClick={() => decide('DISBURSE')}>Confirm disbursement</button>
            <button type="button" className={button} onClick={() => setConfirmDisbursement(false)}>Cancel</button>
          </div>
        </div>
      )}
      {rejecting && (pending || approved) && (
        <form className="mt-4 space-y-2" onSubmit={(event) => { event.preventDefault(); decide('REJECT'); }}>
          <label className="block text-sm font-semibold">Reason shown to member
            <textarea required minLength={3} maxLength={500} className={field} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <button className={button} disabled={busy || reason.trim().length < 3}>Confirm rejection</button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
    </article>
  );
}

function AccountCard({ member, changed }: { member: MemberAccount; changed: () => void }) {
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.put(`/admin/member-accounts/${member.id}`, member.account ? {
        action: 'UPDATE', email, enabled, ...(password ? { password } : {}),
      } : { action: 'CREATE', email, password });
      setEditing(false);
      setPassword('');
      changed();
    } catch (failure) { setError(errorText(failure)); } finally { setBusy(false); }
  };
  return (
    <article className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900">{member.name} · {member.memberCode}</h3>
          <p className="text-sm text-slate-700">{member.group.name} · {member.status}</p>
          {member.account && <p className="break-all text-sm text-slate-700">{member.account.email} · {member.account.enabled ? 'Login enabled' : 'Login disabled'}</p>}
          {(member.status !== 'Active' || member.group.status !== 'Active') &&
            <p className="text-sm text-amber-900">Sign-in requires an active member and group.</p>}
        </div>
        {!editing && <button className={button} onClick={() => {
          setEmail(member.account?.email ?? ''); setEnabled(member.account?.enabled ?? true); setEditing(true);
        }}>{member.account ? 'Manage login' : 'Create login'}</button>}
      </div>
      {editing && (
        <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
          <label className="block text-sm font-semibold">Sign-in email
            <input required type="email" autoComplete="off" maxLength={254} className={field} value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold">{member.account ? 'New password (optional)' : 'Initial password'}
            <input required={!member.account} type="password" autoComplete="new-password" minLength={10} maxLength={72}
              className={field} value={password} onChange={(event) => setPassword(event.target.value)} />
            <span className="text-xs font-normal text-slate-600">At least 10 characters. Share credentials privately.</span>
          </label>
          {member.account && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)} /> Allow member sign-in</label>}
          <div className="flex gap-2">
            <button className={primary} disabled={busy}>Save login</button>
            <button type="button" className={button} disabled={busy} onClick={() => { setPassword(''); setError(''); setEditing(false); }}>Cancel</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
    </article>
  );
}

export function Approvals() {
  const [tab, setTab] = useState<Tab>('requests');
  const [status, setStatus] = useState<Status | ''>('PENDING');
  const [kind, setKind] = useState<Kind | ''>('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [requestId, setRequestId] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<Row>>();
  const [unread, setUnread] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = () => setRevision((previous) => previous + 1);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page) });
    if (tab === 'requests') {
      if (requestId) params.set('requestId', requestId);
      else {
        if (status) params.set('status', status);
        if (kind) params.set('kind', kind);
      }
    }
    if (tab === 'member-accounts' && search) params.set('search', search);
    setLoading(true);
    setError('');
    void api.get<Page<Row>>(`${tab === 'notifications' ? '' : '/admin'}/${tab}?${params}`).then((result) => {
      if (active) setData(result);
    }).catch((failure) => {
      if (active) { setError(errorText(failure)); setData(undefined); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tab, page, status, kind, search, requestId, revision]);

  useEffect(() => {
    let active = true;
    const update = () => void api.get<{ unread: number }>('/notifications').then((result) => {
      if (active) setUnread(result.unread);
    }).catch(() => {});
    update();
    const timer = window.setInterval(update, 20_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [revision]);

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Requests &amp; Approvals</h1>
        <p className="mt-1 text-sm text-slate-600">Review member submissions and manage access to the member app.</p>
      </div>
      <nav aria-label="Approval workspace" className="flex flex-wrap gap-2">
        {(Object.keys(tabs) as Tab[]).map((item) => <button key={item} className={item === tab ? primary : button}
          aria-pressed={item === tab} onClick={() => { setTab(item); setPage(1); setRequestId(''); setData(undefined); }}>
          {tabs[item]}{item === 'notifications' && unread > 0 ? ` (${unread})` : ''}
        </button>)}
      </nav>
      <div className="flex flex-wrap items-end gap-3">
        {tab === 'requests' && !requestId && <>
          <label className="text-sm font-semibold">Status
            <select aria-label="Status" className={field} value={status} onChange={(event) => { setStatus(event.target.value as Status | ''); setPage(1); }}>
              <option value="">All statuses</option>
              {(Object.keys(statuses) as Status[]).map((value) => <option key={value} value={value}>{statuses[value]}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Request type
            <select aria-label="Request type" className={field} value={kind} onChange={(event) => { setKind(event.target.value as Kind | ''); setPage(1); }}>
              <option value="">All request types</option>
              {(Object.keys(kinds) as Kind[]).map((value) => <option key={value} value={value}>{kinds[value]}</option>)}
            </select>
          </label>
        </>}
        {requestId && <button className={button} onClick={() => setRequestId('')}>Back to request list</button>}
        {tab === 'member-accounts' &&
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <label className="text-sm font-semibold">Find a member
              <input className={field} value={searchInput} maxLength={100} onChange={(event) => setSearchInput(event.target.value)} />
            </label>
            <button className={button}>Search</button>
          </form>}
        <button className={button} onClick={refresh}>Refresh</button>
      </div>
      {loading && <p role="status" className="text-sm text-slate-700">Loading…</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {!loading && data?.items.length === 0 && <p className={card}>No matching {tabs[tab].toLowerCase()}.</p>}
      {!loading && data?.items.map((row) => {
        if (tab === 'requests') return <ReviewCard key={row.id} row={row as RequestRow} changed={refresh} />;
        if (tab === 'member-accounts') return <AccountCard key={row.id} member={row as MemberAccount} changed={refresh} />;
        if (tab === 'audit') {
          const entry = row as AuditEntry;
          return <article className={card} key={entry.id}>
            <h3 className="font-bold">{actions[entry.action] ?? entry.action} · {entry.actorName}</h3>
            <p className="break-all text-sm text-slate-700">{dateTime(entry.createdAt)} · {entry.targetId}</p>
            {entry.detail && <p className="mt-1 break-words text-sm">{entry.detail}</p>}
          </article>;
        }
        const entry = row as Notification;
        return <article className={`${card} flex flex-wrap items-center justify-between gap-2`} key={entry.id}>
          <div>
            <h3 className="font-bold">{kinds[entry.kind]} · {actions[entry.event] ?? entry.event}{!entry.readAt && ' · Unread'}</h3>
            <p className="text-sm text-slate-600">{dateTime(entry.createdAt)}</p>
          </div>
          <button className={button} onClick={async () => {
            try {
              await api.post(`/notifications/${entry.id}/read`, {});
              setRequestId(entry.requestId); setPage(1); setData(undefined); setTab('requests'); refresh();
            } catch (failure) { setError(errorText(failure)); }
          }}>Open request</button>
        </article>;
      })}
      {!loading && (page > 1 || data?.hasMore) && <nav aria-label="Search result pages" className="flex items-center gap-2">
        <button className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="text-sm">Page {page}</span>
        <button className={button} disabled={!data?.hasMore} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </section>
  );
}
