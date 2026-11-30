import { createFileRoute } from "@tanstack/react-router";
import { Cable, Clock3, Database, ShieldCheck } from "lucide-react";
import {
  Panel,
  PageHeader,
  Stat,
  StatusDot,
  NotConnected,
} from "@/components/nova/primitives";
import { Badge } from "@/components/ui/badge";
import { useNovaQuery } from "@/components/nova/useApi";
import { describeApiError } from "@/lib/nova/api";
import { pageHead } from "@/lib/nova/head";

export const Route = createFileRoute("/_authenticated/bridge")({
  head: pageHead(
    "MT5 Connection Center",
    "Authenticated read-only MT5 bridge status.",
  ),
  component: Bridge,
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

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function Bridge() {
  const st = useNovaQuery<BridgeStatus>("/v1/bridge/status");
  const acct = useNovaQuery<BridgeAccount>("/v1/bridge/account");
  const connected = st.data?.connected === true;

  return (
    <>
      <PageHeader
        title="MT5 Connection Center"
        subtitle="Monitor the authenticated terminal-side bridge. Credentials stay on the dedicated Windows MT5 host."
        right={<Badge variant="online">READ-ONLY</Badge>}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Bridge status"
          value={
            <span className="flex items-center gap-2">
              <StatusDot
                tone={connected ? "ok" : st.isError ? "down" : "off"}
              />
              {st.isLoading
                ? "Checking…"
                : connected
                  ? "Connected"
                  : "Disconnected"}
            </span>
          }
          hint={st.isError ? describeApiError(st.error) : undefined}
        />
        <Stat
          label="Latency"
          value={
            st.data?.latencyMs != null ? `${st.data.latencyMs} ms` : "—"
          }
        />
        <Stat
          label="Last heartbeat"
          value={formatTimestamp(st.data?.lastHeartbeat)}
        />
        <Stat
          label="Last data sync"
          value={formatTimestamp(st.data?.lastSync)}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Panel title="Broker account" right={!acct.data && <NotConnected />}>
          {acct.data ? (
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="terminal-label">Broker server</dt>
                <dd className="mt-1 font-mono text-sm">{acct.data.server}</dd>
              </div>
              <div>
                <dt className="terminal-label">Account</dt>
                <dd className="mt-1 font-mono text-sm">
                  ••••{String(acct.data.login).slice(-4)}
                </dd>
              </div>
              <div>
                <dt className="terminal-label">Account currency</dt>
                <dd className="mt-1 font-mono text-sm">
                  {acct.data.currency}
                </dd>
              </div>
              <div>
                <dt className="terminal-label">Leverage</dt>
                <dd className="mt-1 font-mono text-sm">
                  1:{acct.data.leverage}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="py-5 text-sm text-muted-foreground">
              {acct.isError
                ? describeApiError(acct.error)
                : "Account metadata appears after the authenticated bridge is verified."}
            </div>
          )}
        </Panel>

        <Panel title="Connection safeguards">
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 text-primary" />
              <span>
                Read-only API boundary. This page cannot place, modify, or close
                orders.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Cable className="mt-0.5 size-4 text-primary" />
              <span>
                MT5 terminal session and tenant token remain on the dedicated
                Windows bridge host.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Database className="mt-0.5 size-4 text-primary" />
              <span>
                Only authenticated, owner-scoped bridge data may be displayed.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Clock3 className="mt-0.5 size-4 text-primary" />
              <span>
                Missing or stale heartbeat must be treated as disconnected, not
                as a successful connection.
              </span>
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant={connected ? "online" : "secondary"}>
              {connected ? "BRIDGE REACHABLE" : "BRIDGE UNAVAILABLE"}
            </Badge>
            <Badge variant="danger">ORDER SUBMISSION OFF</Badge>
          </div>
        </Panel>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        A green bridge heartbeat confirms transport health only. It does not
        prove that market data, account permissions, or any strategy is ready to
        trade.
      </p>
    </>
  );
}
