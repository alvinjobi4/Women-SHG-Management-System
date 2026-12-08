import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { InputError, type Draft } from './domain';
import type { Dashboard } from './api';
import type { AccountStorage } from './storage';
import type { translate } from './messages';
import { Button, Card, Field, Heading, Message, styles } from './ui';

export type Editor = { draft: Draft; previousId?: string };

export function RequestForm({ editor, dashboard, storage, t, money, onSave, close }: {
  editor: Editor; dashboard: Dashboard | null; storage?: AccountStorage;
  t: ReturnType<typeof translate>; money: (paise: number) => string;
  onSave: (draft: Draft, previousId: string | undefined, receipt: string | undefined, queue: boolean) => Promise<void>;
  close: () => void;
}) {
  const [draft, setDraft] = useState(editor.draft);
  const [attachment, setAttachment] = useState<string>();
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = (key: keyof Draft) => (value: string) => setDraft((previous) => ({ ...previous, [key]: value }));
  const attach = async () => {
    setError('');
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], exif: false,
      });
      if (result.canceled) return;
      const { uri, width, height } = result.assets[0];
      const image = ImageManipulator.manipulate(uri);
      if (Math.max(width, height) > 2200) image.resize(width >= height ? { width: 2200 } : { height: 2200 });
      const rendered = await image.renderAsync();
      const { base64 } = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.74, base64: true });
      const size = base64 ? base64.length * 3 / 4 - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0) : 0;
      if (!base64 || size <= 0 || size > 2 * 1024 * 1024 || !base64.startsWith('/9j/')) {
        throw new InputError('INVALID_RECEIPT');
      }
      setAttachment(base64);
      setPreview(undefined);
    } catch {
      setError('INVALID_RECEIPT');
    } finally { setBusy(false); }
  };

  const showPreview = async () => {
    if (preview) { setPreview(undefined); return; }
    try {
      const base64 = attachment ?? (draft.receiptId ? await storage?.readReceipt(draft.receiptId) : undefined);
      if (!base64) throw new InputError('INVALID_RECEIPT');
      setPreview(`data:${base64.startsWith('/9j/') ? 'image/jpeg' : 'image/png'};base64,${base64}`);
    } catch { setError('INVALID_RECEIPT'); }
  };

  const commit = async (queue: boolean) => {
    setBusy(true);
    setError('');
    try {
      await onSave(draft, editor.previousId, attachment, queue);
      close();
    } catch (failure) { setError(failure instanceof InputError ? failure.code : 'STORAGE'); }
    finally { setBusy(false); }
  };

  return <>
    <Heading>{t(draft.kind)}</Heading>
    <Card>
      <Field label={t('amount')} keyboardType="decimal-pad" maxLength={12} value={draft.amount} onChangeText={field('amount')} editable={!busy} />
      {draft.kind === 'SAVINGS' &&
        <Field label={t('period')} keyboardType="numbers-and-punctuation" placeholder="YYYY-MM" maxLength={7}
          value={draft.period} onChangeText={field('period')} editable={!busy} />}
      {draft.kind === 'LOAN' && <>
        <Field label={t('purpose')} multiline maxLength={500} value={draft.purpose} onChangeText={field('purpose')} editable={!busy} />
        <Field label={t('duration')} keyboardType="number-pad" maxLength={3} value={draft.duration} onChangeText={field('duration')} editable={!busy} />
      </>}
      {draft.kind === 'REPAYMENT' && <View style={styles.stack}>
        <Text style={styles.label}>{t('chooseLoan')}</Text>
        {dashboard?.loans.map((loan) => <Button key={loan.id} label={`${loan.purpose} · ${money(loan.outstandingPaise)} · ${loan.loanCode}`}
          selected={loan.id === draft.loanId} secondary={loan.id !== draft.loanId} disabled={busy} onPress={() => field('loanId')(loan.id)} />)}
        {dashboard?.loans.length === 0 && <Text style={styles.muted}>{t('noLoans')}</Text>}
        {!dashboard && <Text style={styles.muted}>{t('OFFLINE')}</Text>}
      </View>}
      {draft.kind !== 'LOAN' && <>
        <Field label={t('date')} keyboardType="numbers-and-punctuation" placeholder="YYYY-MM-DD" maxLength={10}
          value={draft.paymentDate} onChangeText={field('paymentDate')} editable={!busy} />
        <Field label={t('paymentReference')} autoCapitalize="characters" maxLength={60} value={draft.paymentReference}
          onChangeText={field('paymentReference')} editable={!busy} />
        <Text style={styles.label}>{t('receipt')}</Text>
        <Text style={styles.muted}>{t('receiptHint')}</Text>
        <Button secondary disabled={busy} label={t('attach')} onPress={() => void attach()} />
        {(attachment || draft.receiptId) && <>
          <Text style={styles.muted}>{t('receiptSelected')}</Text>
          <Button secondary disabled={busy} label={t(preview ? 'hideReceipt' : 'viewReceipt')} onPress={() => void showPreview()} />
        </>}
        {preview && <Image source={{ uri: preview }} style={styles.image} resizeMode="contain" accessibilityLabel={t('receipt')} />}
      </>}
      {error && <Message error>{t(error)}</Message>}
      <Text style={styles.muted}>{t('reviewNote')}</Text>
      <Button label={t('submit')} disabled={busy || !storage} onPress={() => void commit(true)} />
      <Button secondary label={t('saveDraft')} disabled={busy || !storage} onPress={() => void commit(false)} />
      <Button secondary label={t('cancel')} disabled={busy} onPress={close} />
    </Card>
  </>;
}
