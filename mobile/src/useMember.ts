import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { ApiError, request, type Dashboard, type Session } from './api';
import { InputError, payload, syncDisposition, type Draft } from './domain';
import { accountStorage, type AccountStorage } from './storage';

export function useMember(session: Session, expired: () => void) {
  const [storage, setStorage] = useState<AccountStorage>();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [notice, setNotice] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [revision, setRevision] = useState(0);
  const trigger = useRef<() => void>(() => {});

  useEffect(() => {
    let alive = true;
    let running = false;
    let scheduled = false;
    let connected = true;
    let retryAt = 0;
    let failures = 0;
    let store: AccountStorage | undefined;
    const canSync = () => alive && connected && AppState.currentState !== 'background';

    const refresh = async () => {
      if (!store || !canSync()) return;
      if (running) { scheduled = true; return; }
      running = true;
      setSyncing(true);
      try {
        if (Date.now() >= retryAt) {
          for (const draft of await store.drafts()) {
            if (!canSync()) return;
            if (draft.state !== 'queued') continue;
            try {
              const receipt = draft.receiptId ? await store.readReceipt(draft.receiptId).catch(() => {
                throw new InputError('INVALID_RECEIPT');
              }) : '';
              if (!canSync()) return;
              await request('/member/requests', session.token, payload(draft, receipt));
              const items = await store.update((current) => current.filter(({ id }) => id !== draft.id));
              store.deleteReceipt(draft.receiptId);
              if (alive) setDrafts(items);
              failures = 0;
            } catch (error) {
              if (error instanceof ApiError && syncDisposition(error.status) !== 'blocked') {
                if (error.status === 401 && alive) expired();
                else if (alive) {
                  setOnline(error.status !== 0);
                  setNotice(error.code);
                  retryAt = Date.now() + Math.min(60_000, 2000 * 2 ** Math.min(failures++, 5));
                }
                if (error.status === 401 || error.status === 0) return;
                break;
              }
              // Only a definitive validation/rejection can move a request out of the retry queue.
              const issue = error instanceof ApiError || error instanceof InputError ? error.code : '';
              if (!issue) throw error;
              const items = await store.update((current) => current.map((item) =>
                item.id === draft.id ? { ...item, state: 'blocked', issue } : item));
              if (alive) setDrafts(items);
            }
          }
        }
        if (!alive) return;
        const result = await request<Dashboard>('/member/dashboard', session.token);
        if (!alive) return;
        setOnline(true);
        setDashboard(result);
        setRevision((value) => value + 1);
        setNotice((value) => value === 'OFFLINE' || value === 'SERVER_ERROR' ? '' : value);
        await store.cacheDashboard(result);
      } catch (error) {
        if (!alive) return;
        if (error instanceof ApiError && error.status === 401) expired();
        else {
          if (error instanceof ApiError) setOnline(error.status !== 0);
          setNotice(error instanceof ApiError ? error.code : 'STORAGE');
        }
      } finally {
        running = false;
        if (alive) {
          setSyncing(false);
          if (scheduled) { scheduled = false; void refresh(); }
        }
      }
    };

    void accountStorage(session.user.id).then(async (result) => {
      store = result;
      const [items, lastDashboard] = await Promise.all([store.drafts(), store.readDashboard()]);
      if (!alive) return;
      setDrafts(items);
      setDashboard(lastDashboard);
      setStorage(store);
      void refresh();
    }).catch(() => { if (alive) setNotice('STORAGE'); });

    trigger.current = () => { retryAt = 0; void refresh(); };
    const unsubscribe = NetInfo.addEventListener((state) => {
      const wasOnline = connected;
      connected = state.isConnected !== false;
      if (!connected) setOnline(false);
      if (connected && !wasOnline) { retryAt = 0; void refresh(); }
    });
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 15_000);

    return () => {
      alive = false;
      trigger.current = () => {};
      unsubscribe();
      subscription.remove();
      clearInterval(timer);
    };
  }, [session, expired]);

  const save = async (draft: Draft, previousId: string | undefined, base64: string | undefined, queue: boolean) => {
    if (!storage) throw new InputError('STORAGE');
    if (queue) payload(draft, base64 || draft.receiptId || '');
    const newReceipt = base64 ? storage.writeReceipt(base64) : undefined;
    const receiptId = newReceipt ?? draft.receiptId;
    const next: Draft = { ...draft, state: queue ? 'queued' : 'draft', receiptId, issue: undefined };
    let replaced: Draft | undefined;
    try {
      const items = await storage.update((current) => {
        replaced = current.find(({ id }) => id === (previousId ?? draft.id));
        if (replaced?.state === 'queued') throw new InputError('REQUEST_KEY_CONFLICT');
        if (!replaced && current.length >= 20) throw new InputError('OUTBOX_FULL');
        return [next, ...current.filter(({ id }) => id !== replaced?.id)];
      });
      if (replaced?.receiptId !== receiptId) storage.deleteReceipt(replaced?.receiptId);
      setDrafts(items);
      setNotice(queue ? 'queuedSaved' : 'draftSaved');
      if (queue) trigger.current();
    } catch (error) {
      storage.deleteReceipt(newReceipt);
      throw error;
    }
  };

  const remove = async (draft: Draft) => {
    if (!storage || draft.state === 'queued') return;
    try {
      setDrafts(await storage.update((current) => current.filter(({ id }) => id !== draft.id)));
      storage.deleteReceipt(draft.receiptId);
      setNotice('');
    } catch { setNotice('STORAGE'); }
  };

  return { dashboard, drafts, online, syncing, notice, revision, storage, save, remove, refresh: () => trigger.current() };
}
