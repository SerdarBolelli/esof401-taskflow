import { useState } from 'react';
import { Search, Copy, Check } from 'lucide-react';
import type { StructuredLogEntry } from '../types.ts';

interface LogsViewProps {
  logs: StructuredLogEntry[];
  levelFilter: 'all' | 'info' | 'warn' | 'error';
  searchQuery: string;
  onLevelChange: (level: 'all' | 'info' | 'warn' | 'error') => void;
  onSearchChange: (q: string) => void;
  onRunTraffic: (profile: 'normal' | 'errors' | 'slow' | 'mixed') => Promise<void>;
  trafficRunning: boolean;
}

const LOGQL_QUERIES = [
  { label: 'All TaskFlow logs', query: '{service="taskflow-api"}' },
  { label: 'Errors only (5xx)', query: '{service="taskflow-api", level="error"}' },
  { label: 'Warnings & 404s', query: '{service="taskflow-api", level="warn"}' },
  { label: 'Filter by Student ID', query: '{student_id="20232022946"}' },
];

export function LogsView({
  logs,
  levelFilter,
  searchQuery,
  onLevelChange,
  onSearchChange,
  onRunTraffic,
  trafficRunning,
}: LogsViewProps) {
  const [rawMode, setRawMode] = useState(false);
  const [copiedQuery, setCopiedQuery] = useState<string | null>(null);

  const activeLogQL =
    levelFilter === 'all'
      ? searchQuery.trim()
        ? `{service="taskflow-api"} |= "${searchQuery.trim()}"`
        : '{service="taskflow-api"}'
      : searchQuery.trim()
      ? `{service="taskflow-api", level="${levelFilter}"} |= "${searchQuery.trim()}"`
      : `{service="taskflow-api", level="${levelFilter}"}`;

  const copyText = async (val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedQuery(val);
    setTimeout(() => setCopiedQuery(null), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Filter & LogQL Preview */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'info', 'warn', 'error'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onLevelChange(lvl)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    levelFilter === lvl
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl === 'all' ? 'All Levels' : lvl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setRawMode((prev) => !prev)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {rawMode ? 'Table View' : 'Raw JSON'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search logs or route..."
                className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <button
              type="button"
              disabled={trafficRunning}
              onClick={() => onRunTraffic('errors')}
              className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Trigger Error Log
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="min-w-0">
            <span className="text-xs text-slate-500">Equivalent Grafana Loki Query: </span>
            <code className="font-mono text-xs font-medium text-slate-900">{activeLogQL}</code>
          </div>
          <button
            type="button"
            onClick={() => copyText(activeLogQL)}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200 shrink-0"
          >
            {copiedQuery === activeLogQL ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            Copy
          </button>
        </div>
      </div>

      {/* Log Stream */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <span className="text-sm font-semibold text-slate-900">Structured JSON Logs</span>
          <span className="font-mono text-xs text-slate-500 tabular-nums">{logs.length} entries</span>
        </div>

        {logs.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            No log entries match your current filter. Click “Trigger Error Log” or generate traffic to inspect new events.
          </div>
        ) : rawMode ? (
          <pre className="clean-scroll max-h-[480px] overflow-auto bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-200">
            {logs.map((entry) => JSON.stringify(entry)).join('\n')}
          </pre>
        ) : (
          <div className="overflow-x-auto max-h-[500px] clean-scroll">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Timestamp</th>
                  <th className="px-4 py-2.5 font-medium">Level</th>
                  <th className="px-4 py-2.5 font-medium">Message</th>
                  <th className="px-4 py-2.5 font-medium">Route</th>
                  <th className="px-4 py-2.5 text-right font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Student ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                      {entry.timestamp.replace('T', ' ').slice(0, 19)}
                    </td>
                    <td
                      className={`px-4 py-2.5 font-mono font-semibold uppercase whitespace-nowrap ${
                        entry.level === 'error'
                          ? 'text-red-700'
                          : entry.level === 'warn'
                          ? 'text-amber-700'
                          : 'text-teal-700'
                      }`}
                    >
                      {entry.level}
                    </td>
                    <td className="px-4 py-2.5 text-slate-900">{entry.message}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      {entry.route ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {entry.status_code ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {entry.student_id}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Saved LogQL Examples */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-900">Ready-to-Use Grafana Loki Queries</h3>
        <p className="mt-1 text-xs text-slate-500">
          Docker Compose çalıştırdıktan sonra Grafana → Explore → Loki ekranında bu sorguları kullanıp ekran görüntüsü alabilirsiniz.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {LOGQL_QUERIES.map((item) => (
            <div key={item.query} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-700">{item.label}</div>
                <code className="mt-0.5 block truncate font-mono text-xs text-slate-900">{item.query}</code>
              </div>
              <button
                type="button"
                onClick={() => copyText(item.query)}
                className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200 shrink-0"
              >
                {copiedQuery === item.query ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
