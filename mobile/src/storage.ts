import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { apiUrl, type Dashboard, type Session } from './api';
import { type Draft } from './domain';

const sessionKey = 'shg_member_session';
export const languageKey = 'shg-language';

export async function restoreSession() {
  const raw = await SecureStore.getItemAsync(sessionKey);
  if (!raw) return null;
  const stored = JSON.parse(raw) as { api: string; session: Session };
  return stored.api === apiUrl ? stored.session : null;
}

export function saveSession(session: Session | null) {
  return session ? SecureStore.setItemAsync(sessionKey, JSON.stringify({ api: apiUrl, session }), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  }) : SecureStore.deleteItemAsync(sessionKey);
}

export async function accountStorage(userId: string) {
  const scope = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${apiUrl}|${userId}`);
  return new AccountStorage(scope);
}

export class AccountStorage {
  private updates: Promise<unknown> = Promise.resolve();
  private draftKey: string;
  private dashboardKey: string;
  private receipts: Directory;

  constructor(scope: string) {
    this.draftKey = `shg-drafts-${scope}`;
    this.dashboardKey = `shg-dashboard-${scope}`;
    this.receipts = new Directory(Paths.document, 'shg-receipts', scope);
  }

  async drafts(): Promise<Draft[]> {
    const value = await AsyncStorage.getItem(this.draftKey);
    return value ? JSON.parse(value) as Draft[] : [];
  }

  update(transform: (drafts: Draft[]) => Draft[]) {
    const current = this.updates.catch(() => {}).then(async () => {
      const updated = transform(await this.drafts());
      await AsyncStorage.setItem(this.draftKey, JSON.stringify(updated));
      return updated;
    });
    this.updates = current;
    return current;
  }

  readDashboard() {
    return AsyncStorage.getItem(this.dashboardKey).then((value) => value ? JSON.parse(value) as Dashboard : null);
  }

  cacheDashboard(dashboard: Dashboard) {
    return AsyncStorage.setItem(this.dashboardKey, JSON.stringify(dashboard));
  }

  writeReceipt(base64: string) {
    this.receipts.create({ idempotent: true, intermediates: true });
    const receiptId = Crypto.randomUUID();
    const file = new File(this.receipts, receiptId);
    file.create();
    try {
      file.write(base64, { encoding: 'base64' });
    } catch (error) {
      if (file.exists) file.delete();
      throw error;
    }
    return receiptId;
  }

  readReceipt(receiptId: string) {
    return new File(this.receipts, receiptId).base64();
  }

  deleteReceipt(receiptId?: string) {
    if (!receiptId) return;
    try {
      const file = new File(this.receipts, receiptId);
      if (file.exists) file.delete();
    } catch {
      // Metadata was already committed. A failed cleanup must not resubmit an acknowledged request.
    }
  }
}
