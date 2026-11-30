import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Cable, Clock3, Database, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useNovaAuth } from '../auth/SupabaseAuthProvider';

type NovaConnection = {
  connectionId: string;
  provider: string;
  environment: string;
  recordStatus: string;
  accountLabel: string | null;
  lastVerifiedAt: string | null;
  bridgeAllocated: boolean;
  readiness: string;
  dataVerified: boolean;
  ordersEnabled: false;
  liveTradingEnabled: false;
};

type ConnectionStatus = NovaConnection & {
  state: string;
  note?: string;
};

type BrokerAccount = {
  connected: boolean;
  broker: string;
  platform: string;
  environment: string;
  server: string | null;
  currency: string | null;
  balance: number | null;
  equity: number | null;
  margin: number | null;
  free_margin: number | null;
  margin_level: number | null;
  mode: 'read-only';
  order_submission_enabled: false;
  as_of: string | null;
};

type AccountResponse = {
  connectionId: string;
  state: string;
  dataVerified: boolean;
  checkedAt?: string;
  account?: BrokerAccount;
  ordersEnabled: false;
  liveTradingEnabled: false;
};

type LoadState<T> = {
  data: T | null;
  error: string | null;
};

type ViewMode = 'trading' | 'bridge';

const API_BASE_URL = String(import.meta.env.VITE_NOVA_API_BASE_URL ?? 'https://voom-system-hub.suwapat787.workers.dev').trim().replace(/\/+$/, '');
// Match the deployed System Hub contract; this dashboard deliberately excludes every write route.\nconst CONNECTIONS_PATH = '/v1/connections';
const CONNECTION_DETAIL_PATH = /^\/v1\/connections\/[0-9a-f-]{36}\/(status|account)$/i;

function formatTimestamp(value?: string | null) {
  if (!value) return 'ไม่มีข้อมูล';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function formatAmount(value?: number | null, currency?: string | null) {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value) + (currency ? ` ${currency}` : '');
}

function StatCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0B111E]">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 break-words text-lg font-semibold text-slate-900 dark:text-white">{value}</div>
      {hint && <div className="mt-2 break-words text-xs text-rose-600 dark:text-rose-300">{hint}</div>}
    </section>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0B111E]">
      <h2 className="mb-4 border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-white">{title}</h2>
      {children}
    </section>
  );
}

export default function NovaTradingDashboard({ view = 'trading' }: { view?: ViewMode }) {
  const { session, loading: authLoading, configured: authConfigured } = useNovaAuth();
  const [connection, setConnection] = useState<LoadState<ConnectionStatus>>({ data: null, error: null });
  const [account, setAccount] = useState<LoadState<AccountResponse>>({ data: null, error: null });
  const [refreshing, setRefreshing] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!API_BASE_URL || !session?.access_token) {
      setRefreshing(false);
      setConnection({ data: null, error: !API_BASE_URL ? 'ยังไม่ได้ตั้งค่า System Hub URL' : 'กรุณาเข้าสู่ระบบก่อน' });
      setAccount({ data: null, error: null });
      return;
    }

    setRefreshing(true);
    const read = async <T,>(path: string): Promise<T> => {
      if (path !== CONNECTIONS_PATH && !CONNECTION_DETAIL_PATH.test(path)) {
        throw new Error('Blocked by read-only API policy');
      }
      const response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'GET',
        headers: { accept: 'application/json', authorization: `Bearer ${session.access_token}` },
        cache: 'no-store',
      });
      if (response.status === 401) throw new Error('Session ถูกปฏิเสธโดย System Hub');
      if (response.status === 403) throw new Error('บัญชีไม่มีสิทธิ์เข้าถึงข้อมูลนี้');
      if (!response.ok) throw new Error(`System Hub ตอบกลับ HTTP ${response.status}`);
      return response.json() as Promise<T>;
    };

    try {
      const list = await read<{ connections: NovaConnection[] }>(CONNECTIONS_PATH);
      const selected = (list.connections ?? []).find(
        (item) => item.provider === 'exness_mt5' && item.environment === 'demo',
      );

      if (!selected) {
        setConnection({ data: null, error: 'ยังไม่มี MT5 Demo connection สำหรับบัญชีนี้' });
        setAccount({ data: null, error: 'ไม่พบ connection ที่ผูกกับบัญชีผู้ใช้' });
        setLastChecked(new Date().toISOString());
        return;
      }

      const [statusResult, accountResult] = await Promise.allSettled([
        read<ConnectionStatus>(`/v1/connections/${selected.connectionId}/status`),
        read<AccountResponse>(`/v1/connections/${selected.connectionId}/account`),
      ]);

      setConnection(statusResult.status === 'fulfilled'
        ? { data: statusResult.value, error: null }
        : { data: { ...selected, state: selected.readiness }, error: statusResult.reason instanceof Error ? statusResult.reason.message : 'โหลดสถานะ Connection ไม่สำเร็จ' });
      setAccount(accountResult.status === 'fulfilled'
        ? { data: accountResult.value, error: null }
        : { data: null, error: accountResult.reason instanceof Error ? accountResult.reason.message : 'โหลดข้อมูลบัญชีไม่สำเร็จ' });
      setLastChecked(new Date().toISOString());
    } catch (error) {
      const message = error instanceof Error ? error.message : 'โหลดข้อมูลจาก System Hub ไม่สำเร็จ';
      setConnection({ data: null, error: message });
      setAccount({ data: null, error: null });
      setLastChecked(new Date().toISOString());
    } finally {
      setRefreshing(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const accountData = account.data?.account;
  const connected = account.data?.dataVerified === true && accountData?.connected === true;
  const isBridgeView = view === 'bridge';

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest text-cyan-600 dark:text-cyan-400">
            <Activity className="h-4 w-4" /> NOVA SYSTEM · MT5 READ-ONLY
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {isBridgeView ? 'MT5 Connection Center' : 'NOVA Trading Dashboard'}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
            {isBridgeView
              ? 'ตรวจสอบสถานะ MT5 Bridge และข้อมูลบัญชีผ่าน VOOM System Hub ที่ยืนยันตัวตนแล้ว'
              : 'ติดตามสถานะ MT5 Demo และข้อมูลบัญชีจาก VOOM System Hub โดยไม่เปิดสิทธิ์ส่งคำสั่งเทรด'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-700 dark:text-amber-300">LIVE TRADING OFF</span>
          <button type="button" onClick={() => void refresh()} disabled={refreshing || authLoading} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">
            {refreshing ? 'กำลังตรวจสอบ…' : 'Refresh'}
          </button>
        </div>
      </header>

      {!authConfigured && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">Supabase Auth ยังไม่ได้ตั้งค่าใน Root Frontend</div>}
      {!authLoading && authConfigured && !session && <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">ต้องเข้าสู่ระบบก่อนจึงจะอ่านข้อมูลจาก System Hub ได้</div>}
      {!API_BASE_URL && <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">ยังไม่มีค่า VITE_NOVA_API_BASE_URL — ไม่มีการใช้ข้อมูลจำลอง</div>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="MT5 Demo Bridge" value={<span className={connected ? 'text-emerald-600' : 'text-slate-500'}>{connected ? 'Verified' : connection.data?.state ?? 'Unavailable'}</span>} hint={connection.error ?? account.error ?? undefined} />
        <StatCard label="Broker Server" value={accountData?.server ?? '—'} />
        <StatCard label="Account Currency" value={accountData?.currency ?? '—'} />
        <StatCard label="Account Equity" value={formatAmount(accountData?.equity, accountData?.currency)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={isBridgeView ? 'Broker Account Metadata' : 'Trading Runtime'}>
          {isBridgeView ? (
            <dl className="grid gap-4 sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Broker server</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{accountData?.server ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Connection</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{connection.data?.recordStatus ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Currency</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{accountData?.currency ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Balance</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{formatAmount(accountData?.balance, accountData?.currency)}</dd></div>
            </dl>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><div className="flex items-center gap-2 text-xs text-slate-500"><Cable className="h-4 w-4" /> Bridge Transport</div><div className="mt-2 font-mono text-base text-slate-900 dark:text-white">{connected ? 'BRIDGE ONLINE' : 'WAITING FOR BRIDGE'}</div></div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><div className="flex items-center gap-2 text-xs text-slate-500"><ShieldAlert className="h-4 w-4" /> Execution Authority</div><div className="mt-2 font-mono text-base font-bold text-rose-600">DISABLED</div></div>
            </div>
          )}
          {account.error && <p className="mt-3 text-xs text-rose-600">{account.error}</p>}
          {connection.data?.lastVerifiedAt && <p className="mt-3 text-xs text-slate-500">Last verified: {formatTimestamp(connection.data.lastVerifiedAt)}</p>}
        </Panel>

        <Panel title={isBridgeView ? 'Connection Safeguards' : 'Risk & Execution Safeguards'}>
          {isBridgeView ? (
            <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /> ใช้เฉพาะ authenticated read-only API</li>
              <li className="flex gap-2"><Database className="h-4 w-4 shrink-0 text-emerald-600" /> ข้อมูลบัญชีถูกจำกัดตามเจ้าของบัญชีที่ยืนยันตัวตน</li>
              <li className="flex gap-2"><Clock3 className="h-4 w-4 shrink-0 text-emerald-600" /> สถานะ connection ไม่ถือเป็นหลักฐานว่า Bridge ออนไลน์ จนกว่า account read จะผ่าน</li>
              <li>ไม่รับ Broker password, API key หรือ secret ใน Browser</li>
            </ul>
          ) : (
            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between"><span>Order submission</span><strong className="text-rose-600">DISABLED</strong></div>
              <div className="flex items-center justify-between"><span>Live trading</span><strong className="text-rose-600">DISABLED</strong></div>
              <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs dark:border-slate-700">Risk thresholds ยังไม่ถูกเปิดเผยผ่าน read-only System Hub API จึงไม่แสดงตัวเลขที่ไม่ได้ตรวจสอบ</p>
            </div>
          )}
        </Panel>
      </div>

      {!isBridgeView && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Market Data"><div className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">Normalized quotes/candles ยังไม่ถูกเปิดเผยใน Root Dashboard contract จึงไม่แสดงราคาหรือกราฟจำลอง</div></Panel>
          <Panel title="Positions & Trade History"><div className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">ยังไม่มี owner-scoped read endpoint สำหรับ positions, pending orders และ historical deals</div></Panel>
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40">
        <span>Read-only boundary · GET only · no broker mutations</span>
        <span>Last checked: {formatTimestamp(lastChecked)}</span>
      </footer>
    </main>
  );
}
