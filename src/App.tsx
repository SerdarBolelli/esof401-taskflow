import { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  BarChart3,
  ScrollText,
  FileCode2,
  FileCheck2,
  Download,
  Menu,
  X,
} from 'lucide-react';
import type {
  HealthPayload,
  NavTab,
  ObservabilitySummary,
  StructuredLogEntry,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from './types.ts';
import { TasksView } from './components/TasksView.tsx';
import { MetricsView } from './components/MetricsView.tsx';
import { LogsView } from './components/LogsView.tsx';
import { ConfigsView } from './components/ConfigsView.tsx';
import { SubmissionView } from './components/SubmissionView.tsx';
import { renderArchitecturePngBase64 } from './components/ArchitectureDiagram.tsx';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof CheckSquare }[] = [
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'metrics', label: 'Metrics', icon: BarChart3 },
  { id: 'logs', label: 'Logs', icon: ScrollText },
  { id: 'configs', label: 'Architecture', icon: FileCode2 },
  { id: 'submission', label: 'Report & GitHub', icon: FileCheck2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('tasks');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [summary, setSummary] = useState<ObservabilitySummary | null>(null);
  const [rawMetrics, setRawMetrics] = useState('');
  const [logs, setLogs] = useState<StructuredLogEntry[]>([]);
  const [logLevel, setLogLevel] = useState<'all' | 'info' | 'warn' | 'error'>('all');
  const [logSearch, setLogSearch] = useState('');

  const [loadingTasks, setLoadingTasks] = useState(true);
  const [trafficRunning, setTrafficRunning] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const fetchTasks = useCallback(async () => {
    const res = await fetch('/api/tasks');
    if (res.ok) {
      const data = (await res.json()) as { items: TaskItem[] };
      setTasks(data.items);
    }
    setLoadingTasks(false);
  }, []);

  const fetchHealth = useCallback(async () => {
    const res = await fetch('/health');
    if (res.ok) {
      setHealth((await res.json()) as HealthPayload);
    }
  }, []);

  const fetchObservability = useCallback(async () => {
    const [sumRes, metricsRes] = await Promise.all([
      fetch('/api/observability/summary'),
      fetch('/metrics'),
    ]);
    if (sumRes.ok) {
      setSummary((await sumRes.json()) as ObservabilitySummary);
    }
    if (metricsRes.ok) {
      setRawMetrics(await metricsRes.text());
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    const params = new URLSearchParams();
    if (logLevel !== 'all') params.set('level', logLevel);
    if (logSearch.trim()) params.set('search', logSearch.trim());
    params.set('limit', '120');
    const res = await fetch(`/api/logs?${params.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { items: StructuredLogEntry[] };
      setLogs(data.items);
    }
  }, [logLevel, logSearch]);

  useEffect(() => {
    void fetchTasks();
    void fetchHealth();
    void fetchObservability();
  }, [fetchTasks, fetchHealth, fetchObservability]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  // Light polling while viewing live metrics or logs
  useEffect(() => {
    if (activeTab !== 'metrics' && activeTab !== 'logs') return;
    const id = setInterval(() => {
      if (activeTab === 'metrics') {
        void fetchObservability();
        void fetchHealth();
      } else {
        void fetchLogs();
      }
    }, 5000);
    return () => clearInterval(id);
  }, [activeTab, fetchObservability, fetchHealth, fetchLogs]);

  const handleCreateTask = async (payload: {
    title: string;
    description: string;
    priority: TaskPriority;
    category: TaskCategory;
  }) => {
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      showNotice('Görev oluşturulamadı.');
      return;
    }
    await Promise.all([fetchTasks(), fetchLogs(), fetchObservability()]);
    showNotice('Yeni görev eklendi ve JSON info logu üretildi.');
  };

  const handleToggleTask = async (task: TaskItem) => {
    const res = await fetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ done: !task.done }),
    });
    if (res.ok) {
      await Promise.all([fetchTasks(), fetchLogs(), fetchObservability()]);
    }
  };

  const handleDeleteTask = async (id: string) => {
    const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await Promise.all([fetchTasks(), fetchLogs(), fetchObservability()]);
      showNotice('Görev silindi.');
    }
  };

  const handleRunTraffic = async (profile: 'normal' | 'errors' | 'slow' | 'mixed') => {
    setTrafficRunning(true);
    try {
      const res = await fetch('/api/traffic/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile }),
      });
      if (!res.ok) {
        showNotice('Trafik testi başarısız oldu.');
        return;
      }
      const data = (await res.json()) as { executed: number };
      await Promise.all([fetchTasks(), fetchHealth(), fetchObservability(), fetchLogs()]);
      showNotice(`${data.executed} istek çalıştırıldı; metrikler ve loglar güncellendi.`);
    } finally {
      setTrafficRunning(false);
    }
  };

  const handleQuickDownloadReport = async () => {
    setDownloadingDocx(true);
    try {
      let architecturePngBase64: string | undefined;
      try {
        architecturePngBase64 = await renderArchitecturePngBase64();
      } catch {
        architecturePngBase64 = undefined;
      }
      const res = await fetch('/api/report/docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ architecturePngBase64 }),
      });
      if (!res.ok) throw new Error('failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Serdar_Bolelli_20232022946_ESOF401_Final.docx';
      a.click();
      URL.revokeObjectURL(url);
      showNotice('Word raporu indirildi (.docx).');
    } catch {
      showNotice('Word raporu indirilemedi.');
    } finally {
      setDownloadingDocx(false);
    }
  };

  const activeLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Tasks';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-200 px-5">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            TaskFlow Console
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <div className="font-semibold text-slate-900">Serdar Bolelli</div>
          <div className="mt-0.5 font-mono tabular-nums">20232022946</div>
          <div className="mt-1 text-slate-400">ESOF401 · Nişantaşı Univ.</div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-base font-bold text-slate-900">TaskFlow Console</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 truncate text-sm">
              <span className="text-slate-400 whitespace-nowrap shrink-0">ESOF401</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <h1 className="font-semibold text-slate-900 truncate whitespace-nowrap">{activeLabel}</h1>
            </div>
          </div>

          <button
            type="button"
            disabled={downloadingDocx}
            onClick={handleQuickDownloadReport}
            className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadingDocx ? 'Generating...' : 'Download .docx'}</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {notice && (
            <div
              role="status"
              className="mb-5 rounded-md border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900"
            >
              {notice}
            </div>
          )}

          {activeTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              health={health}
              loading={loadingTasks}
              onCreateTask={handleCreateTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onRunTraffic={handleRunTraffic}
              trafficRunning={trafficRunning}
            />
          )}

          {activeTab === 'metrics' && (
            <MetricsView
              summary={summary}
              rawMetrics={rawMetrics}
              trafficRunning={trafficRunning}
              onRunTraffic={handleRunTraffic}
              onRefresh={async () => {
                await Promise.all([fetchObservability(), fetchHealth()]);
              }}
            />
          )}

          {activeTab === 'logs' && (
            <LogsView
              logs={logs}
              levelFilter={logLevel}
              searchQuery={logSearch}
              onLevelChange={setLogLevel}
              onSearchChange={setLogSearch}
              onRunTraffic={handleRunTraffic}
              trafficRunning={trafficRunning}
            />
          )}

          {activeTab === 'configs' && <ConfigsView onNotify={showNotice} />}

          {activeTab === 'submission' && <SubmissionView onNotify={showNotice} />}
        </main>
      </div>
    </div>
  );
}
