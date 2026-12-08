import type { Kind, Status } from './domain';

export const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
export const configured = /^https?:\/\/[^/]+(?:\/.*)?$/.test(apiUrl) && (__DEV__ || apiUrl.startsWith('https://'));
export type Member = { id: string; name: string; memberId: string; role: 'MEMBER' };
export type Session = { token: string; user: Member };
export type Page<T> = { items: T[]; hasMore: boolean };
export type Loan = { id: string; loanCode: string; purpose: string; outstandingPaise: number };
export type Dashboard = {
  name: string; memberCode: string; groupName: string; monthlyContributionPaise: number;
  savingsPaise: number; outstandingPaise: number; loans: Loan[]; unread: number;
};
export type RequestRow = {
  id: string; kind: Kind; status: Status; amountPaise: number; createdAt: string;
  interestRate: number | null; interestPaise: number | null; rejectionReason: string | null;
};
export type Transaction = { id: string; transactionCode: string; type: string; amountPaise: number; date: string };
export type Notice = { id: string; requestId: string; kind: Kind; event: string; readAt: string | null; createdAt: string };

export class ApiError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}

export async function request<T>(endpoint: string, token?: string, body?: unknown): Promise<T> {
  if (!configured) throw new ApiError(0, 'API_CONFIG');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(apiUrl + endpoint, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, data?.code ?? 'SERVER_ERROR');
    if (!data) throw new ApiError(502, 'SERVER_ERROR');
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (__DEV__) console.warn('Member API connection failed', endpoint, error instanceof Error ? error.message : String(error));
    throw new ApiError(0, 'OFFLINE');
  } finally {
    clearTimeout(timer);
  }
}
