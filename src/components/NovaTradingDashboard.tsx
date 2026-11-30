import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Cable, Clock3, Database, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useNovaAuth } from '../auth/SupabaseAuthProvider';

type BridgeStatus = {
  connected: boolean;
  lastHeartbeat: string | null;
  lastSync: string | null;
  latencyMs: number | null;
};

type BridgeAccount = {
  server: string;
  login: string;
  currency: string;
  leverage: number;
  tradeAllowed: false;
};

type RiskPolicy = {
  dailyLossLimit?: number | string;
  maxExposure?: number | string;
  maxOrders?: number;
  rules?: string[];
};

type LoadState<T> = {
  data: T | null;
  error: string | null;
};

type ViewMode = 'trading' | 'bridge';

const API_BASE_URL = String(import.meta.env.VITE_NOVA_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const READ_ONLY_PATHS = ['/v1/bridge/status', '/v1/bridge/account', '/v1/risk/policy'] as const;

function formatTimestamp(value?: string | null) {
  if (!value) return 'ไม่มีข้อมูล';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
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
  const [bridge, setBridge] = useState<LoadState<BridgeStatus>>({ data: null, error: null });
  const [account, setAccount] = useState<LoadState<BridgeAccount>>({ data: null, error: null });
  const [risk, setRisk] = useState<LoadState<RiskPolicy>>({ data: null, error: null });
  const [refreshing, setRefreshing] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (!API_BASE_URL || !session?.access_token) {
      setBridge({ data: null, error: !API_BASE_URL ? 'ยังไม่ได้ตั้งค่า NOVA API URL' : 'กรุณาเข้าสู่ระบบก่อน' });
      setAccount({ data: null, error: null });
      setRisk({ data: null, error: null });
      return;
    }

    setRefreshing(true);
    const read = async <T,>(path: (typeof READ_ONLY_PATHS)[number]): Promise<T> => {
      if (!READ_ONLY_PATHS.includes(path)) throw new Error('Blocked by read-only API policy');
      const response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'GET',
        headers: { accept: 'application/json', authorization: `Bearer ${session.access_token}` },
        signal,
        cache: 'no-store',
      });
      if (response.status === 401) throw new Error('Session ถูกปฏิเสธโดย NOVA API');
      if (response.status === 403) throw new Error('บัญชีไม่มีสิทธิ์เข้าถึงข้อมูลนี้');
      if (!response.ok) throw new Error(`NOVA API ตอบกลับ HTTP ${response.status}`);
      return response.json() as Promise<T>;
    };

    const [bridgeResult, accountResult, riskResult] = await Promise.allSettled([
      read<BridgeStatus>('/v1/bridge/status'),
      read<BridgeAccount>('/v1/bridge/account'),
      read<RiskPolicy>('/v1/risk/policy'),
    ]);

    if (signal?.aborted) return;
    setBridge(bridgeResult.status === 'fulfilled'
      ? { data: bridgeResult.value, error: null }
      : { data: null, error: bridgeResult.reason instanceof Error ? bridgeResult.reason.message : 'โหลดสถานะ Bridge ไม่สำเร็จ' });
    setAccount(accountResult.status === 'fulfilled'
      ? { data: accountResult.value, error: null }
      : { data: null, error: accountResult.reason instanceof Error ? accountResult.reason.message : 'โหลดข้อมูลบัญชีไม่สำเร็จ' });
    setRisk(riskResult.status === 'fulfilled'
      ? { data: riskResult.value, error: null }
      : { data: null, error: riskResult.reason instanceof Error ? riskResult.reason.message : 'โหลด Risk Policy ไม่สำเร็จ' });
    setLastChecked(new Date().toISOString());
    setRefreshing(false);
  }, [session?.access_token]);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const timer = window.setInterval(() => {
      const next = new AbortController();
      void refresh(next.signal);
    }, 30_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refresh]);

  const connected = bridge.data?.connected === true;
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
              ? 'ตรวจสอบสถานะ MT5 Bridge และข้อมูลบัญชีผ่าน NOVA API ที่ผ่านการยืนยันตัวตน'
              : 'หน้าติดตามสถานะระบบเทรด ข้อมูลบัญชี และ Risk Policy โดย Trading Engine ยังคงทำงานภายใน NOVA Backend'}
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
      {!authLoading && authConfigured && !session && <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">ต้องเข้าสู่ระบบก่อนจึงจะอ่านข้อมูลจาก NOVA API ได้</div>}
      {!API_BASE_URL && <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">ยังไม่มีค่า VITE_NOVA_API_BASE_URL — แสดงสถานะเป็น unavailable และไม่มีการใช้ข้อมูลจำลอง</div>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="MT5 Bridge" value={<span className={connected ? 'text-emerald-600' : 'text-slate-500'}>{bridge.data ? (connected ? 'Connected' : 'Disconnected') : 'Unavailable'}</span>} hint={bridge.error ?? undefined} />
        <StatCard label="Broker Server" value={account.data?.server ?? '—'} />
        <StatCard label="Account Currency" value={account.data?.currency ?? '—'} />
        <StatCard label="Bridge Latency" value={bridge.data?.latencyMs != null ? `${bridge.data.latencyMs} ms` : '—'} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={isBridgeView ? 'Broker Account Metadata' : 'Trading Runtime'}>
          {isBridgeView ? (
            <dl className="grid gap-4 sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Broker server</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{account.data?.server ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Account</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{account.data?.login ? `••••${String(account.data.login).slice(-4)}` : '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Currency</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{account.data?.currency ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Leverage</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{account.data?.leverage ? `1:${account.data.leverage}` : '—'}</dd></div>
            </dl>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><div className="flex items-center gap-2 text-xs text-slate-500"><Cable className="h-4 w-4" /> Bridge Transport</div><div className="mt-2 font-mono text-base text-slate-900 dark:text-white">{connected ? 'BRIDGE ONLINE' : 'WAITING FOR BRIDGE'}</div></div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><div className="flex items-center gap-2 text-xs text-slate-500"><ShieldAlert className="h-4 w-4" /> Execution Authority</div><div className="mt-2 font-mono text-base font-bold text-rose-600">DISABLED</div></div>
            </div>
          )}
          {account.error && <p className="mt-3 text-xs text-rose-600">{account.error}</p>}
        </Panel>

        <Panel title={isBridgeView ? 'Connection Safeguards' : 'Risk Policy'}>
          {isBridgeView ? (
            <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /> ใช้เฉพาะ authenticated read-only API</li>
              <li className="flex gap-2"><Database className="h-4 w-4 shrink-0 text-emerald-600" /> ข้อมูลต้องถูกจำกัดตามเจ้าของบัญชี (owner-scoped)</li>
              <li className="flex gap-2"><Clock3 className="h-4 w-4 shrink-0 text-emerald-600" /> Heartbeat ขาดหรือเก่า ไม่ถือว่าเชื่อมต่อสำเร็จ</li>
              <li>ไม่รับ Broker password, API key หรือ secret ใน Browser</li>
            </ul>
          ) : risk.data ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <div><dt className="text-xs text-slate-500">Daily Loss Limit</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{risk.data.dailyLossLimit ?? 'Not reported'}</dd></div>
              <div><dt className="text-xs text-slate-500">Max Exposure</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{risk.data.maxExposure ?? 'Not reported'}</dd></div>
              <div><dt className="text-xs text-slate-500">Max Orders</dt><dd className="mt-1 font-mono text-sm text-slate-900 dark:text-white">{risk.data.maxOrders ?? 'Not reported'}</dd></div>
            </dl>
          ) : <p className="text-sm text-slate-500">{risk.error ?? 'Risk policy unavailable'}</p>}
        </Panel>
      </div>

      {!isBridgeView && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Market Data"><div className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">API ปัจจุบันยังไม่เปิดเผย normalized quotes/candles จึงไม่แสดงราคา กราฟ หรือ Equity Curve ที่สร้างขึ้นเอง</div></Panel>
          <Panel title="Positions & Trade History"><div className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">API ปัจจุบันยังไม่มี owner-scoped read endpoints สำหรับ positions, orders และ historical deals</div></Panel>
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40">
        <span>Read-only boundary · GET only · no broker mutations</span>
        <span>Last checked: {formatTimestamp(lastChecked)}</span>
      </footer>
    </main>
  );
}
