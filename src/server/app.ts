import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { CONFIG_CATALOG, readConfigFile } from './configCatalog.ts';
import { getLogs, SERVICE_METADATA, writeLog } from './logger.ts';
import { createMetricsRegistry } from './metrics.ts';
import { generateFinalReportDocx } from './reportGenerator.ts';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskCategory = 'Packaging' | 'CI/CD' | 'Monitoring' | 'Logging' | 'Report';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  category: TaskCategory;
  done: boolean;
  created_at: string;
  updated_at: string;
}

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().default(''),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  category: z.enum(['Packaging', 'CI/CD', 'Monitoring', 'Logging', 'Report']).optional().default('Packaging'),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  category: z.enum(['Packaging', 'CI/CD', 'Monitoring', 'Logging', 'Report']).optional(),
  done: z.boolean().optional(),
});

const trafficSchema = z.object({
  profile: z.enum(['normal', 'errors', 'slow', 'mixed']).optional().default('mixed'),
});

const reportBodySchema = z.object({
  architecturePngBase64: z.string().max(8_000_000).optional(),
});

function createInitialTasks(): TaskItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tsk-101',
      title: 'Push project to public GitHub repository',
      description: 'Upload all source files, Dockerfile, docker-compose.yml, and .github/workflows/ci-cd.yml to SerdarBolelli/esof401-taskflow.',
      priority: 'high',
      category: 'CI/CD',
      done: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'tsk-102',
      title: 'Verify GitHub Actions build, test, and package run',
      description: 'Confirm green pipeline checkmarks and optional GHCR image push after pushing to main.',
      priority: 'high',
      category: 'CI/CD',
      done: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'tsk-103',
      title: 'Run docker compose up --build locally',
      description: 'Start taskflow-app, prometheus, loki, promtail, and grafana containers and check healthy status.',
      priority: 'high',
      category: 'Packaging',
      done: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'tsk-104',
      title: 'Capture Prometheus targets and Grafana dashboard screenshots',
      description: 'Run generate-traffic script and verify Serdar Bolelli (20232022946) appears in dashboard title.',
      priority: 'medium',
      category: 'Monitoring',
      done: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'tsk-105',
      title: 'Filter error logs in Grafana Loki using LogQL',
      description: 'Query {service="taskflow-api", level="error"} and save screenshot showing student_id field.',
      priority: 'medium',
      category: 'Logging',
      done: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'tsk-106',
      title: 'Insert screenshots into Word report and upload to Sanal Kampus',
      description: 'Finalize Serdar_Bolelli_20232022946_ESOF401_Final.docx before 25 December, 23:59.',
      priority: 'high',
      category: 'Report',
      done: false,
      created_at: now,
      updated_at: now,
    },
  ];
}

function normalizeRouteLabel(pathname: string): string {
  if (pathname === '/health') return '/health';
  if (pathname === '/metrics') return '/metrics';
  if (pathname === '/api/tasks') return '/api/tasks';
  if (pathname === '/api/tasks/simulate-error') return '/api/tasks/simulate-error';
  if (pathname === '/api/tasks/simulate-slow') return '/api/tasks/simulate-slow';
  if (pathname.startsWith('/api/tasks/')) return '/api/tasks/:id';
  if (pathname.startsWith('/api/configs/')) return '/api/configs/:id';
  if (pathname.startsWith('/api/')) return pathname;
  return '/static';
}

export function createApp(options: { getActivePort?: () => number | null } = {}) {
  const app = express();
  const metrics = createMetricsRegistry();
  const tasks = new Map<string, TaskItem>();

  for (const item of createInitialTasks()) {
    tasks.set(item.id, item);
  }

  const syncTaskGauges = () => {
    let open = 0;
    let done = 0;
    for (const t of tasks.values()) {
      if (t.done) done += 1;
      else open += 1;
    }
    metrics.tasksGauge.set({ status: 'open' }, open);
    metrics.tasksGauge.set({ status: 'done' }, done);
    return { open, done };
  };

  syncTaskGauges();
  app.use(express.json({ limit: '5mb' }));

  // Observability middleware: measures latency, updates Prometheus metrics, writes structured JSON logs.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const startNs = process.hrtime.bigint();
    const isTracked =
      req.path === '/health' ||
      req.path === '/metrics' ||
      req.path.startsWith('/api/');

    if (!isTracked) {
      return next();
    }

    // Avoid spamming logs/metrics on dashboard polling endpoints.
    const isQuietPoll =
      req.path === '/api/logs' ||
      req.path === '/api/observability/summary' ||
      req.path.startsWith('/api/configs');

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const routeLabel = normalizeRouteLabel(req.path);
      const status = res.statusCode;

      if (!isQuietPoll) {
        metrics.recordRequest({
          method: req.method,
          route: routeLabel,
          status_code: status,
          duration_ms: Number(durationMs.toFixed(2)),
        });

        // Skip duplicate logging for routes that already emitted specific contextual logs
        if (routeLabel !== '/metrics' && routeLabel !== '/api/tasks/simulate-error' && routeLabel !== '/api/tasks/simulate-slow') {
          const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
          writeLog(level, `${req.method} ${req.path} completed with ${status}`, {
            method: req.method,
            route: routeLabel,
            status_code: status,
            duration_ms: Number(durationMs.toFixed(2)),
          });
        }
      }
    });

    next();
  });

  // Health endpoint required by ESOF401 assignment
  app.get('/health', (_req: Request, res: Response) => {
    const { open, done } = syncTaskGauges();
    res.status(200).json({
      status: 'ok',
      service: SERVICE_METADATA.service,
      version: SERVICE_METADATA.version,
      student: SERVICE_METADATA.student,
      student_id: SERVICE_METADATA.student_id,
      course: SERVICE_METADATA.course,
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor(process.uptime()),
      memory_rss_mb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
      tasks: { open, done, total: open + done },
    });
  });

  // Real Prometheus metrics exposition endpoint
  app.get('/metrics', async (_req: Request, res: Response) => {
    try {
      syncTaskGauges();
      res.setHeader('Content-Type', metrics.register.contentType);
      res.status(200).send(await metrics.register.metrics());
    } catch {
      res.status(500).send('Failed to collect metrics');
    }
  });

  // Simulation endpoints for monitoring and log verification (registered before :id)
  app.get('/api/tasks/simulate-error', (_req: Request, res: Response) => {
    writeLog('error', 'Simulated database connection timeout triggered for observability test', {
      method: 'GET',
      route: '/api/tasks/simulate-error',
      status_code: 500,
      error_code: 'ERR_SIMULATED_TIMEOUT',
    });
    res.status(500).json({
      error: 'Simulated internal server error',
      error_code: 'ERR_SIMULATED_TIMEOUT',
      student_id: SERVICE_METADATA.student_id,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/tasks/simulate-slow', async (_req: Request, res: Response) => {
    const delayMs = 650;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    writeLog('warn', `Slow endpoint exceeded latency threshold (${delayMs}ms)`, {
      method: 'GET',
      route: '/api/tasks/simulate-slow',
      status_code: 200,
      duration_ms: delayMs,
    });
    res.status(200).json({
      status: 'completed_slowly',
      delay_ms: delayMs,
      note: 'This request is intentionally delayed to populate Prometheus latency panels.',
      student_id: SERVICE_METADATA.student_id,
    });
  });

  // Task CRUD API
  app.get('/api/tasks', (req: Request, res: Response) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const items = Array.from(tasks.values())
      .filter((t) => {
        if (statusFilter === 'open' && t.done) return false;
        if (statusFilter === 'done' && !t.done) return false;
        if (search) {
          const hay = `${t.title} ${t.description} ${t.category}`.toLowerCase();
          return hay.includes(search);
        }
        return true;
      })
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

    res.status(200).json({
      items,
      total: tasks.size,
      filtered: items.length,
    });
  });

  app.post('/api/tasks', (req: Request, res: Response) => {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      writeLog('warn', 'Invalid task creation payload rejected', {
        method: 'POST',
        route: '/api/tasks',
        status_code: 400,
      });
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const now = new Date().toISOString();
    const task: TaskItem = {
      id: `tsk-${randomUUID().slice(0, 6)}`,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      category: parsed.data.category,
      done: false,
      created_at: now,
      updated_at: now,
    };

    tasks.set(task.id, task);
    syncTaskGauges();
    writeLog('info', `Task created: ${task.title}`, {
      method: 'POST',
      route: '/api/tasks',
      status_code: 201,
      task_id: task.id,
    });

    res.status(201).json(task);
  });

  app.patch('/api/tasks/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const existing = tasks.get(id);
    if (!existing) {
      writeLog('warn', `Task not found for update: ${id}`, {
        method: 'PATCH',
        route: '/api/tasks/:id',
        status_code: 404,
        task_id: id,
      });
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const updated: TaskItem = {
      ...existing,
      ...parsed.data,
      updated_at: new Date().toISOString(),
    };
    tasks.set(id, updated);
    syncTaskGauges();

    writeLog('info', `Task updated: ${updated.title} (done=${updated.done})`, {
      method: 'PATCH',
      route: '/api/tasks/:id',
      status_code: 200,
      task_id: id,
    });

    res.status(200).json(updated);
  });

  app.delete('/api/tasks/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const existing = tasks.get(id);
    if (!existing) {
      writeLog('warn', `Task not found for deletion: ${id}`, {
        method: 'DELETE',
        route: '/api/tasks/:id',
        status_code: 404,
        task_id: id,
      });
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    tasks.delete(id);
    syncTaskGauges();
    writeLog('info', `Task deleted: ${existing.title}`, {
      method: 'DELETE',
      route: '/api/tasks/:id',
      status_code: 200,
      task_id: id,
    });

    res.status(200).json({ deleted: true, id });
  });

  // Live observability endpoints for the React preview console
  app.get('/api/logs', (req: Request, res: Response) => {
    const level = typeof req.query.level === 'string' ? req.query.level : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const limitParam = typeof req.query.limit === 'string' ? Number(req.query.limit) : 120;
    const logs = getLogs({
      level,
      search,
      limit: Number.isFinite(limitParam) ? limitParam : 120,
    });
    res.status(200).json({ items: logs, count: logs.length });
  });

  app.get('/api/observability/summary', async (_req: Request, res: Response) => {
    const { open, done } = syncTaskGauges();
    const summary = await metrics.getSummary(open, done);
    res.status(200).json(summary);
  });

  // Safe internal traffic generator (strictly calls hardcoded loopback endpoints)
  app.post('/api/traffic/run', async (req: Request, res: Response) => {
    const parsed = trafficSchema.safeParse(req.body ?? {});
    const profile = parsed.success ? parsed.data.profile : 'mixed';
    const activePort = options.getActivePort?.() ?? null;

    if (!activePort) {
      res.status(503).json({ error: 'Server port unavailable for traffic run' });
      return;
    }

    const baseUrl = `http://127.0.0.1:${activePort}`;
    const results: { step: string; status: number }[] = [];

    const hit = async (step: string, path: string, init?: RequestInit) => {
      const response = await fetch(`${baseUrl}${path}`, init);
      results.push({ step, status: response.status });
      return response;
    };

    try {
      if (profile === 'normal' || profile === 'mixed') {
        await hit('GET /health', '/health');
        await hit('GET /api/tasks', '/api/tasks');
        await hit('GET /api/tasks?status=open', '/api/tasks?status=open');
        const created = await hit('POST /api/tasks (synthetic)', '/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `Traffic check ${new Date().toISOString().slice(11, 19)}`,
            description: 'Synthetic request generated to populate Prometheus and Loki.',
            priority: 'low',
            category: 'Monitoring',
          }),
        });
        if (created.ok) {
          const data = (await created.json()) as { id?: string };
          if (data.id) {
            await hit(`PATCH /api/tasks/${data.id}`, `/api/tasks/${data.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ done: true }),
            });
            await hit(`DELETE /api/tasks/${data.id}`, `/api/tasks/${data.id}`, {
              method: 'DELETE',
            });
          }
        }
      }

      if (profile === 'errors' || profile === 'mixed') {
        await hit('GET /api/tasks/missing-id (404)', '/api/tasks/non-existent-id', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ done: true }) });
        await hit('GET /api/tasks/simulate-error (500)', '/api/tasks/simulate-error');
      }

      if (profile === 'slow' || profile === 'mixed') {
        await hit('GET /api/tasks/simulate-slow (650ms)', '/api/tasks/simulate-slow');
      }

      res.status(200).json({ profile, executed: results.length, results });
    } catch {
      res.status(500).json({ error: 'Traffic simulation encountered an internal error' });
    }
  });

  // Repository configuration file viewer (strict allowlist)
  app.get('/api/configs', (_req: Request, res: Response) => {
    res.status(200).json({ items: CONFIG_CATALOG });
  });

  app.get('/api/configs/:id', (req: Request, res: Response) => {
    const found = CONFIG_CATALOG.find((c) => c.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Configuration entry not found' });
      return;
    }
    const fileResult = readConfigFile(found.path);
    if (!fileResult) {
      res.status(404).json({ error: 'Configuration file missing from repository' });
      return;
    }
    res.status(200).json(fileResult);
  });

  // Word report (.docx) download endpoints
  const sendDocxReport = async (res: Response, architecturePngBase64?: string) => {
    const { open, done } = syncTaskGauges();
    const summary = await metrics.getSummary(open, done);
    const recentLogs = getLogs({ limit: 10 });
    const buffer = await generateFinalReportDocx({
      summary,
      recentLogs,
      architecturePngBase64,
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Serdar_Bolelli_20232022946_ESOF401_Final.docx"'
    );
    res.status(200).send(buffer);
  };

  app.get('/api/report/docx', async (_req: Request, res: Response) => {
    try {
      await sendDocxReport(res);
    } catch {
      res.status(500).json({ error: 'Failed to generate Word report' });
    }
  });

  app.post('/api/report/docx', async (req: Request, res: Response) => {
    try {
      const parsed = reportBodySchema.safeParse(req.body ?? {});
      const png = parsed.success ? parsed.data.architecturePngBase64 : undefined;
      await sendDocxReport(res, png);
    } catch {
      res.status(500).json({ error: 'Failed to generate Word report' });
    }
  });

  // Seed startup log message so Loki/logs viewer immediately shows Serdar Bolelli's ID
  writeLog('info', 'TaskFlow API initialized and ready to accept requests', {
    route: '/startup',
    status_code: 200,
  });

  return { app, metrics };
}
