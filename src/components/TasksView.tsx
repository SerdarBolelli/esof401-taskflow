import { useState, type FormEvent } from 'react';
import { Check, Plus, Search, Trash2, Activity, RefreshCw } from 'lucide-react';
import type { HealthPayload, TaskCategory, TaskItem, TaskPriority } from '../types.ts';

interface TasksViewProps {
  tasks: TaskItem[];
  health: HealthPayload | null;
  loading: boolean;
  onCreateTask: (payload: {
    title: string;
    description: string;
    priority: TaskPriority;
    category: TaskCategory;
  }) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onRunTraffic: (profile: 'normal' | 'errors' | 'slow' | 'mixed') => Promise<void>;
  trafficRunning: boolean;
}

const CATEGORIES: TaskCategory[] = ['Packaging', 'CI/CD', 'Monitoring', 'Logging', 'Report'];
const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

export function TasksView({
  tasks,
  health,
  loading,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onRunTraffic,
  trafficRunning,
}: TasksViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done'>('all');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('Packaging');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showHealthJson, setShowHealthJson] = useState(false);

  const openCount = tasks.filter((t) => !t.done).length;
  const doneCount = tasks.filter((t) => t.done).length;

  const filtered = tasks.filter((task) => {
    if (statusFilter === 'open' && task.done) return false;
    if (statusFilter === 'done' && !task.done) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${task.title} ${task.description} ${task.category}`.toLowerCase().includes(q);
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setFormError('Görev başlığı en az 2 karakter olmalıdır.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateTask({
        title: title.trim(),
        description: description.trim(),
        priority,
        category,
      });
      setTitle('');
      setDescription('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Tasks</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {tasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {openCount} open · {doneCount} completed
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Service Health</div>
          <div className="mt-2 text-2xl font-semibold text-teal-700">
            {health ? health.status.toUpperCase() : 'Checking'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Uptime {health ? `${health.uptime_seconds}s` : '—'} · RSS {health ? `${health.memory_rss_mb} MB` : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Student Identity</div>
          <div className="mt-2 text-lg font-semibold text-slate-900">
            Serdar Bolelli
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            ID 20232022946 · ESOF401
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Quick Verification</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={trafficRunning}
              onClick={() => onRunTraffic('mixed')}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${trafficRunning ? 'animate-spin' : ''}`} />
              {trafficRunning ? 'Running...' : 'Run Traffic'}
            </button>
            <button
              type="button"
              onClick={() => setShowHealthJson((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Activity className="h-3.5 w-3.5" />
              /health
            </button>
          </div>
        </div>
      </div>

      {showHealthJson && health && (
        <div className="rounded-lg border border-slate-200 bg-slate-900 p-4 text-slate-100">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono">GET /health · HTTP 200</span>
            <button
              type="button"
              onClick={() => setShowHealthJson(false)}
              className="text-slate-300 hover:text-white"
            >
              Close
            </button>
          </div>
          <pre className="clean-scroll overflow-x-auto font-mono text-xs leading-relaxed">
            {JSON.stringify(health, null, 2)}
          </pre>
        </div>
      )}

      {/* Main Split: Task List + Create Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Task List */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-8">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'open', 'done'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'all' ? 'All Tasks' : tab === 'open' ? 'Open' : 'Completed'}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {loading ? (
            <div className="divide-y divide-slate-100 p-4">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-14 animate-pulse rounded bg-slate-100 my-2" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-900">No tasks match the current view.</p>
              <p className="mt-1 text-xs text-slate-500">
                Add a new task using the form or reset your search filter.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filtered.map((task) => (
                <li
                  key={task.id}
                  className="flex items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task)}
                      aria-label={task.done ? 'Mark as open' : 'Mark as completed'}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        task.done
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-300 bg-white hover:border-teal-600'
                      }`}
                    >
                      {task.done && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.done ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono">{task.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'high'
                              ? 'font-medium text-red-700'
                              : task.priority === 'medium'
                              ? 'font-medium text-amber-700'
                              : 'text-slate-500'
                          }
                        >
                          Priority: {task.priority}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="rounded-md p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Create Task Form */}
        <aside className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4 h-fit">
          <h2 className="text-base font-semibold text-slate-900">New Task</h2>
          <p className="mt-1 text-xs text-slate-500">
            Creates a live record via <span className="font-mono">POST /api/tasks</span> and emits a structured JSON info log.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-slate-700">
                Title
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Verify Prometheus alert rule"
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label htmlFor="task-desc" className="block text-xs font-medium text-slate-700">
                Description
              </label>
              <textarea
                id="task-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note or verification step"
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-cat" className="block text-xs font-medium text-slate-700">
                  Phase
                </label>
                <select
                  id="task-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskCategory)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-prio" className="block text-xs font-medium text-slate-700">
                  Priority
                </label>
                <select
                  id="task-prio"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-700">{formError}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Creating...' : 'Add Task'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
