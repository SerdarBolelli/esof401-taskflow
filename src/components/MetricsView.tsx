import { useState } from 'react';
import { RefreshCw, Copy, Check } from 'lucide-react';
import type { ObservabilitySummary } from '../types.ts';

interface MetricsViewProps {
  summary: ObservabilitySummary | null;
  rawMetrics: string;
  trafficRunning: boolean;
  onRunTraffic: (profile: 'normal' | 'errors' | 'slow' | 'mixed') => Promise<void>;
  onRefresh: () => Promise<void>;
}

export function MetricsView({
  summary,
  rawMetrics,
  trafficRunning,
  onRunTraffic,
  onRefresh,
}: MetricsViewProps) {
  const [copied, setCopied] = useState(false);

  const series = summary?.latency_series ?? [];
  const maxLatency = Math.max(50, ...series.map((s) => s.duration_ms));
  const chartW = 640;
  const chartH = 210;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const linePoints = series.map((pt, idx) => {
    const x = series.length > 1 ? padL + (idx / (series.length - 1)) * plotW : padL + plotW / 2;
    const y = padT + plotH - (pt.duration_ms / maxLatency) * plotH;
    return { x, y, pt };
  });

  const pathD = linePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const statusTotals = summary?.status_breakdown ?? [];
  const maxStatus = Math.max(1, ...statusTotals.map((s) => s.count));

  const copyMetrics = async () => {
    await navigator.clipboard.writeText(rawMetrics);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Action Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Traffic Generator & Live Prometheus Scraper</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Fire real HTTP requests against TaskFlow endpoints to populate latency, status, and error metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={trafficRunning}
            onClick={() => onRunTraffic('normal')}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Normal (2xx)
          </button>
          <button
            type="button"
            disabled={trafficRunning}
            onClick={() => onRunTraffic('errors')}
            className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Errors (404 / 500)
          </button>
          <button
            type="button"
            disabled={trafficRunning}
            onClick={() => onRunTraffic('slow')}
            className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Slow (650ms)
          </button>
          <button
            type="button"
            disabled={trafficRunning}
            onClick={() => onRunTraffic('mixed')}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${trafficRunning ? 'animate-spin' : ''}`} />
            Mixed Burst
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Requests</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary?.total_requests ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">Counter: taskflow_http_requests_total</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">4xx / 5xx Errors</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-red-700">
            {(summary?.total_errors_4xx ?? 0) + (summary?.total_errors_5xx ?? 0)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary?.total_errors_4xx ?? 0} client · {summary?.total_errors_5xx ?? 0} server
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Avg / p95 Latency</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary?.avg_duration_ms ?? 0} ms
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            p95: {summary?.p95_duration_ms ?? 0} ms
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Memory RSS</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary?.memory_rss_mb ?? 0} MB
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Uptime {summary?.uptime_seconds ?? 0}s
          </div>
        </div>
      </div>

      {/* Charts Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Request Response Time (ms)</h3>
            <span className="font-mono text-xs text-slate-500">Last {series.length} requests</span>
          </div>

          {series.length === 0 ? (
            <div className="flex h-[210px] items-center justify-center text-xs text-slate-500">
              No request samples yet. Click “Mixed Burst” above to generate live latency data.
            </div>
          ) : (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="mt-4 h-[210px] w-full">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH - t * plotH;
                const val = Math.round(t * maxLatency);
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                    <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                      {val}
                    </text>
                  </g>
                );
              })}

              <path d={pathD} fill="none" stroke="#0f766e" strokeWidth="2" strokeLinejoin="round" />

              {linePoints.map(({ x, y, pt }) => (
                <circle
                  key={pt.seq}
                  cx={x}
                  cy={y}
                  r={pt.status_code >= 500 ? 4.5 : pt.duration_ms > 200 ? 4 : 3}
                  fill={pt.status_code >= 500 ? '#dc2626' : pt.status_code >= 400 ? '#d97706' : '#0f766e'}
                >
                  <title>{`${pt.method} ${pt.route} -> ${pt.status_code} (${pt.duration_ms} ms)`}</title>
                </circle>
              ))}
            </svg>
          )}
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
            <span>Teal: HTTP 2xx</span>
            <span>Amber: HTTP 4xx</span>
            <span>Red: HTTP 5xx</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Requests by Status Group</h3>
          <div className="mt-6 space-y-5">
            {statusTotals.map((row) => {
              const pct = Math.round((row.count / maxStatus) * 100);
              const color =
                row.status_group === '5xx'
                  ? 'bg-red-600'
                  : row.status_group === '4xx'
                  ? 'bg-amber-500'
                  : 'bg-teal-700';
              return (
                <div key={row.status_group}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium text-slate-700">HTTP {row.status_group}</span>
                    <span className="font-mono tabular-nums text-slate-600">{row.count}</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded bg-slate-100">
                    <div className={`h-full rounded ${color}`} style={{ width: `${row.count > 0 ? Math.max(pct, 4) : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Route Breakdown Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Route Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Method</th>
                <th className="px-5 py-2.5 font-medium">Route</th>
                <th className="px-5 py-2.5 text-right font-medium">Requests</th>
                <th className="px-5 py-2.5 text-right font-medium">Avg Latency</th>
                <th className="px-5 py-2.5 text-right font-medium">Errors</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(summary?.route_breakdown ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-slate-500">
                    No tracked requests recorded yet.
                  </td>
                </tr>
              ) : (
                (summary?.route_breakdown ?? []).map((r) => (
                  <tr key={`${r.method}-${r.route}`} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-mono font-semibold text-slate-700">{r.method}</td>
                    <td className="px-5 py-2.5 font-mono text-slate-900">{r.route}</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">{r.count}</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">{r.avg_ms} ms</td>
                    <td className={`px-5 py-2.5 text-right font-mono tabular-nums ${r.errors > 0 ? 'font-semibold text-red-700' : 'text-slate-500'}`}>
                      {r.errors}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Raw Prometheus Exposition */}
      <div className="rounded-lg border border-slate-200 bg-slate-900 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
          <div className="font-mono text-xs text-slate-300">GET /metrics — Prometheus Exposition Output</div>
          <button
            type="button"
            onClick={copyMetrics}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="clean-scroll max-h-72 overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
          {rawMetrics || '# Metrics loading...'}
        </pre>
      </div>
    </div>
  );
}
