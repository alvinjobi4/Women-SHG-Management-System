import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { ApiError, configured, request, type Notice, type Page, type RequestRow, type Session, type Transaction } from './src/api';
import { newDraft, type Draft, type Kind } from './src/domain';
import { Button, Card, Field, Heading, Message, styles } from './src/ui';
import { languageKey, restoreSession, saveSession } from './src/storage';
import { RequestForm, type Editor } from './src/RequestForm';
import { translate, type Language } from './src/messages';
import { useMember } from './src/useMember';

const tabs = ['home', 'requests', 'activity', 'alerts'] as const;
type Tab = typeof tabs[number];
type Translator = ReturnType<typeof translate>;

function errorCode(error: unknown) {
  return error instanceof ApiError ? error.code : 'STORAGE';
}

function List<T extends { id: string }>({ endpoint, token, revision, empty, t, row, expired }: {
  endpoint: string; token: string; revision: number; empty: string; t: Translator;
  row: (item: T) => ReactNode; expired: () => void;
}) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Page<T>>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void request<Page<T>>(`${endpoint}?page=${page}`, token).then((data) => {
      if (active) { setResult(data); setError(''); }
    }).catch((failure) => {
      if (!active) return;
      if (failure instanceof ApiError && failure.status === 401) expired();
      else setError(errorCode(failure));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [endpoint, token, page, revision, expired]);
  const changePage = (value: number) => { setResult(undefined); setLoading(true); setPage(value); };
  return <>
    {loading && <ActivityIndicator accessibilityLabel={t('loading')} color="#176553" />}
    {error && <Message error>{t(error)}</Message>}
    {!error && result?.items.length === 0 && <Text style={styles.muted}>{t(empty)}</Text>}
    {result?.items.map((item) => <View key={item.id}>{row(item)}</View>)}
    {(page > 1 || result?.hasMore) && <View style={styles.row}>
      <Button label={t('previous')} secondary disabled={page <= 1 || loading} onPress={() => changePage(page - 1)} />
      <Button label={t('next')} secondary disabled={!result?.hasMore || loading} onPress={() => changePage(page + 1)} />
    </View>}
  </>;
}

function MemberArea({ session, lang, toggle, signOut, expired }: {
  session: Session; lang: Language; toggle: () => void; signOut: () => void; expired: () => void;
}) {
  const t = translate(lang);
  const [tab, setTab] = useState<Tab>('home');
  const [editor, setEditor] = useState<Editor>();
  const [readError, setReadError] = useState('');
  const [reading, setReading] = useState<string>();
  const { dashboard, drafts, online, syncing, notice, revision, storage, save, remove, refresh } = useMember(session, expired);
  const money = (paise: number) => new Intl.NumberFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 2,
  }).format(paise / 100);
  const date = (value: string) => new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
  const create = (kind: Kind, loanId = '') => {
    const draft = newDraft(Crypto.randomUUID(), kind, kind === 'SAVINGS' ? dashboard?.monthlyContributionPaise : undefined);
    setEditor({ draft: { ...draft, loanId } });
    setTab('requests');
  };
  const edit = (draft: Draft) => {
    setEditor({ previousId: draft.id, draft: draft.state === 'blocked' ? { ...draft, id: Crypto.randomUUID() } : draft });
  };
  const markRead = async (item: Notice) => {
    setReading(item.id);
    setReadError('');
    try { await request(`/notifications/${item.id}/read`, session.token, {}); refresh(); }
    catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) expired();
      else setReadError(errorCode(failure));
    } finally { setReading(undefined); }
  };

  return <>
    <View style={styles.header}>
      <Text accessibilityRole="header" style={styles.brand}>{t('brand')}</Text>
      <Button label={t('language')} secondary onPress={toggle} />
    </View>
    <ScrollView key={editor?.draft.id ?? tab} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroller}>
      {online === false && <Message>{t('offlineStatus')}</Message>}
      {notice && <Message error={!['draftSaved', 'queuedSaved', 'OFFLINE'].includes(notice)}>{t(notice)}</Message>}
      {editor ? (
        <RequestForm key={editor.draft.id} editor={editor} dashboard={dashboard} storage={storage} t={t}
          money={money} onSave={save} close={() => setEditor(undefined)} />
      ) : tab === 'home' ? <>
        <Heading>{t('dashboard')}</Heading>
        <Card>
          <Text style={styles.subheading}>{dashboard?.name ?? session.user.name}</Text>
          {dashboard && <Text style={styles.muted}>{dashboard.groupName} · {dashboard.memberCode}</Text>}
          {dashboard && online !== true && <Text style={styles.muted}>{t('lastKnown')}</Text>}
          {dashboard && <View style={styles.metrics}>
            <View style={styles.metric}><Text style={styles.label}>{t('savingsTotal')}</Text><Text style={styles.total}>{money(dashboard.savingsPaise)}</Text></View>
            <View style={styles.metric}><Text style={styles.label}>{t('loanTotal')}</Text><Text style={styles.total}>{money(dashboard.outstandingPaise)}</Text></View>
          </View>}
          {dashboard && <Text style={styles.text}>{t('monthly')} · {money(dashboard.monthlyContributionPaise)}</Text>}
          <Button label={t(syncing ? 'syncing' : 'refresh')} disabled={syncing} secondary onPress={refresh} />
        </Card>
        <Button label={t('sendSavings')} disabled={!storage} onPress={() => create('SAVINGS')} />
        <Button label={t('askLoan')} disabled={!storage} onPress={() => create('LOAN')} />
        <Button label={t('sendRepayment')} disabled={!storage || dashboard?.loans.length === 0} onPress={() => create('REPAYMENT')} />
        {dashboard && <>
          <Heading>{t('activeLoans')}</Heading>
          {!dashboard.loans.length && <Text style={styles.muted}>{t('noLoans')}</Text>}
          {dashboard.loans.map((loan) => <Card key={loan.id}>
            <Text style={styles.subheading}>{loan.purpose}</Text>
            <Text style={styles.muted}>{loan.loanCode}</Text>
            <Text style={styles.text}>{t('balance')} · {money(loan.outstandingPaise)}</Text>
            <Button secondary label={t('sendRepayment')} disabled={!storage} onPress={() => create('REPAYMENT', loan.id)} />
          </Card>)}
        </>}
        <Button label={t('signOut')} secondary onPress={signOut} />
      </> : tab === 'requests' ? <>
        <Heading>{t('requests')}</Heading>
        <View style={styles.row}>
          <Button secondary label={t('sendSavings')} disabled={!storage} onPress={() => create('SAVINGS')} />
          <Button secondary label={t('askLoan')} disabled={!storage} onPress={() => create('LOAN')} />
          <Button secondary label={t('sendRepayment')} disabled={!storage || dashboard?.loans.length === 0} onPress={() => create('REPAYMENT')} />
        </View>
        {drafts.length > 0 && <>
          <Heading>{t('outbox')}</Heading>
          {drafts.some((draft) => draft.state === 'queued') && <Button label={t(syncing ? 'syncing' : 'retry')} secondary disabled={syncing} onPress={refresh} />}
          {drafts.map((draft) => <Card key={draft.id}>
            <Text style={styles.subheading}>{t(draft.kind)}{draft.amount && ` · ₹${draft.amount}`}</Text>
            <Text style={styles.text}>{t(draft.state)}</Text>
            {draft.issue && <Message error>{t(draft.issue)}</Message>}
            {draft.state !== 'queued' && <View style={styles.row}>
              <Button secondary label={t(draft.state === 'draft' ? 'edit' : 'editBlocked')} onPress={() => edit(draft)} />
              <Button secondary label={t('deleteDraft')} onPress={() => void remove(draft)} />
            </View>}
          </Card>)}
        </>}
        <Heading>{t('requestHistory')}</Heading>
        <List<RequestRow> endpoint="/member/requests" empty="noRequests" token={session.token} revision={revision} expired={expired}
          t={t} row={(item) => <Card>
            <Text style={styles.subheading}>{t(item.kind)} · {money(item.amountPaise)}</Text>
            <Text style={styles.text}>{t(item.status)}</Text>
            <Text style={styles.muted}>{date(item.createdAt)}</Text>
            {item.interestPaise !== null && <Text style={styles.text}>{t('approvedTerms')} · {money(item.amountPaise + item.interestPaise)} ({item.interestRate}%)</Text>}
            {item.rejectionReason && <><Text style={styles.label}>{t('rejection')}</Text><Text style={styles.text}>{item.rejectionReason}</Text></>}
          </Card>} />
      </> : tab === 'activity' ? <>
        <Heading>{t('transactionHistory')}</Heading>
        <Text style={styles.muted}>{t('reviewNote')}</Text>
        <Button label={t(syncing ? 'syncing' : 'refresh')} secondary disabled={syncing} onPress={refresh} />
        <List<Transaction> endpoint="/member/transactions" empty="noTransactions" token={session.token} revision={revision} expired={expired}
          t={t} row={(item) => <Card>
            <Text style={styles.subheading}>{t(item.type)} · {money(item.amountPaise)}</Text>
            <Text style={styles.muted}>{date(item.date)} · {item.transactionCode}</Text>
          </Card>} />
      </> : <>
        <Heading>{t('alerts')}</Heading>
        <Button label={t(syncing ? 'syncing' : 'refresh')} secondary disabled={syncing} onPress={refresh} />
        {readError && <Message error>{t(readError)}</Message>}
        <List<Notice> endpoint="/notifications" empty="noAlerts" token={session.token} revision={revision} expired={expired}
          t={t} row={(item) => <Card>
            <Text style={styles.subheading}>{t(item.kind)} · {t(item.event)}</Text>
            <Text style={styles.muted}>{date(item.createdAt)}{item.readAt ? '' : ` · ${t('unread')}`}</Text>
            {!item.readAt && <Button secondary label={t('read')} disabled={reading === item.id} onPress={() => void markRead(item)} />}
          </Card>} />
      </>}
    </ScrollView>
    {!editor && <View style={styles.nav}>
      {tabs.map((item) => (
        <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }}
          onPress={() => setTab(item)} style={[styles.navButton, tab === item && styles.navActive]}>
          <Text style={styles.label}>{t(item)}{item === 'alerts' && dashboard?.unread ? ` (${dashboard.unread})` : ''}</Text>
        </Pressable>
      ))}
    </View>}
  </>;
}

function AppContent() {
  const [lang, setLang] = useState<Language>('en');
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const t = translate(lang);

  useEffect(() => {
    void Promise.all([restoreSession(), AsyncStorage.getItem(languageKey)]).then(([stored, language]) => {
      if (configured) setSession(stored);
      if (language === 'kn') setLang('kn');
    }).catch(() => setError('STORAGE')).finally(() => setReady(true));
  }, []);

  const signOut = useCallback((reason = '') => {
    setSession(null);
    setPassword('');
    setError(reason);
    void saveSession(null).catch(() => setError('STORAGE'));
  }, []);
  const expired = useCallback(() => signOut('SESSION_EXPIRED'), [signOut]);
  const toggle = () => {
    const language = lang === 'en' ? 'kn' : 'en';
    setLang(language);
    void AsyncStorage.setItem(languageKey, language).catch(() => setError('STORAGE'));
  };
  const login = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await request<Session>('/auth/login', undefined, { email: email.trim(), password, role: 'MEMBER' });
      if (result.user?.role !== 'MEMBER' || !result.user.memberId) throw new ApiError(403, 'FORBIDDEN');
      await saveSession(result);
      setPassword('');
      setSession(result);
    } catch (failure) { setError(errorCode(failure)); }
    finally { setBusy(false); }
  };

  return <SafeAreaView style={styles.root}>
    <StatusBar barStyle="dark-content" />
    {!ready ? <ActivityIndicator accessibilityLabel={t('loading')} color="#176553" /> : session ? (
      <MemberArea key={session.user.id} session={session} lang={lang} toggle={toggle} signOut={() => signOut()} expired={expired} />
    ) : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroller}>
      <View style={styles.row}><Heading>{t('brand')}</Heading><Button secondary label={t('language')} onPress={toggle} /></View>
      <Text style={styles.text}>{t('memberPortal')}</Text>
      <Card>
        <Heading>{t('signIn')}</Heading>
        <Field label={t('email')} keyboardType="email-address" autoComplete="email" autoCapitalize="none"
          maxLength={254} value={email} onChangeText={setEmail} editable={!busy} />
        <Field label={t('password')} secureTextEntry autoComplete="current-password" maxLength={72}
          value={password} onChangeText={setPassword} editable={!busy} />
        {!configured && <Message error>{t('API_CONFIG')}</Message>}
        {error && <Message error>{t(error)}</Message>}
        <Button label={t(busy ? 'loading' : 'signIn')} disabled={busy || !configured || !email.trim() || !password} onPress={() => void login()} />
      </Card>
    </ScrollView>}
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><AppContent /></SafeAreaProvider>;
}
