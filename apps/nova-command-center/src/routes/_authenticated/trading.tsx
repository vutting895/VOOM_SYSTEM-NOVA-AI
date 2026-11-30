import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  CandlestickChart,
  ShieldAlert,
} from "lucide-react";
import {
  Panel,
  PageHeader,
  Stat,
  StatusDot,
  EmptyState,
} from "@/components/nova/primitives";
import { Badge } from "@/components/ui/badge";
import { useNovaQuery } from "@/components/nova/useApi";
import { describeApiError } from "@/lib/nova/api";
import { pageHead } from "@/lib/nova/head";

export const Route = createFileRoute("/_authenticated/trading")({
  head: pageHead(
    "NOVA Trading",
    "Read-only trading monitor connected to the MT5 bridge.",
  ),
  component: Trading,
});

interface BridgeStatus {
  connected: boolean;
  lastHeartbeat: string | null;
  lastSync: string | null;
  latencyMs: number | null;
}

interface BridgeAccount {
  server: string;
  login: string;
  currency: string;
  leverage: number;
  tradeAllowed: false;
}

interface RiskPolicy {
  dailyLossLimit?: number | string;
  maxExposure?: number | string;
  maxOrders?: number;
  rules?: string[];
}

function Trading() {
  const bridge = useNovaQuery<BridgeStatus>("/v1/bridge/status");
  const account = useNovaQuery<BridgeAccount>("/v1/bridge/account");
  const risk = useNovaQuery<RiskPolicy>("/v1/risk/policy");
  const connected = bridge.data?.connected === true;

  return (
    <>
      <PageHeader
        title="NOVA Trading"
        subtitle="Trading system monitor. Strategy execution remains inside NOVA; this web application is a read-only control surface."
        right={<Badge variant="danger">LIVE TRADING OFF</Badge>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="MT5 bridge"
          value={
            <span className="flex items-center gap-2">
              <StatusDot tone={connected ? "ok" : "off"} />
              {connected ? "Connected" : "Not connected"}
            </span>
          }
          hint={bridge.isError ? describeApiError(bridge.error) : undefined}
        />
        <Stat label="Broker" value={account.data?.server ?? "—"} />
        <Stat label="Account currency" value={account.data?.currency ?? "—"} />
        <Stat
          label="Bridge latency"
          value={
            bridge.data?.latencyMs != null
              ? `${bridge.data.latencyMs} ms`
              : "—"
          }
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel
          title="Trading runtime"
          right={<Badge variant="online">READ-ONLY MONITOR</Badge>}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card/50 p-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Activity className="size-4" /> Runtime connection
              </div>
              <div className="mt-2 font-mono text-lg">
                {connected ? "BRIDGE ONLINE" : "WAITING FOR BRIDGE"}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card/50 p-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldAlert className="size-4" /> Execution authority
              </div>
              <div className="mt-2 font-mono text-lg text-destructive">
                DISABLED
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Bot start, pause, stop, duplication, and order controls are
            intentionally absent until a separately reviewed NOVA control-plane
            contract exists.
          </p>
        </Panel>

        <Panel
          title="Risk policy"
          right={!risk.data && <Badge variant="secondary">UNAVAILABLE</Badge>}
        >
          {risk.data ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="terminal-label">Daily loss limit</dt>
                <dd className="mt-1 font-mono text-sm">
                  {risk.data.dailyLossLimit ?? "Not reported"}
                </dd>
              </div>
              <div>
                <dt className="terminal-label">Max exposure</dt>
                <dd className="mt-1 font-mono text-sm">
                  {risk.data.maxExposure ?? "Not reported"}
                </dd>
              </div>
              <div>
                <dt className="terminal-label">Max orders</dt>
                <dd className="mt-1 font-mono text-sm">
                  {risk.data.maxOrders ?? "Not reported"}
                </dd>
              </div>
            </dl>
          ) : (
            <EmptyState
              title={
                risk.isError
                  ? describeApiError(risk.error)
                  : "Risk policy not connected"
              }
            >
              The page does not substitute sample limits for the server-owned
              NOVA risk policy.
            </EmptyState>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel
          title="Market data"
          right={<Badge variant="secondary">WAITING FOR API CONTRACT</Badge>}
        >
          <EmptyState title="No verified quote feed available">
            The current Command Center contract exposes bridge heartbeat and
            account metadata, but not a normalized quote or candle endpoint. No
            generated prices or demo equity curve are shown here.
          </EmptyState>
        </Panel>
        <Panel
          title="Positions & trade history"
          right={<Badge variant="secondary">NOT EXPOSED</Badge>}
        >
          <EmptyState title="Read endpoints not yet available">
            Position, order, and historical-deal views will be added only after
            the NOVA Worker exposes owner-scoped, read-only endpoints backed by
            the existing MT5 bridge.
          </EmptyState>
        </Panel>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
        <BarChart3 className="mt-0.5 size-4 shrink-0" />
        <p>
          Do not interpret a connected terminal as a profitable or trade-ready
          strategy. Performance metrics require verified trade history and a
          defined calculation window.
        </p>
      </div>
    </>
  );
}
