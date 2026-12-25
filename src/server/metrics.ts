import client from 'prom-client';
import { SERVICE_METADATA } from './logger.ts';

export interface LatencyPoint {
  seq: number;
  timestamp: string;
  route: string;
  method: string;
  status_code: number;
  duration_ms: number;
}

export interface ObservabilityRegistry {
  register: client.Registry;
  httpRequestsTotal: client.Counter<'method' | 'route' | 'status_code'>;
  httpRequestDuration: client.Histogram<'method' | 'route' | 'status_code'>;
  httpErrorsTotal: client.Counter<'method' | 'route' | 'status_code'>;
  tasksGauge: client.Gauge<'status'>;
  recordRequest: (sample: Omit<LatencyPoint, 'seq' | 'timestamp'>) => void;
  getSummary: (openTasks: number, doneTasks: number) => Promise<ObservabilitySummary>;
  resetSamples: () => void;
}

export interface ObservabilitySummary {
  total_requests: number;
  total_errors_4xx: number;
  total_errors_5xx: number;
  avg_duration_ms: number;
  p95_duration_ms: number;
  status_breakdown: { status_group: string; count: number }[];
  route_breakdown: { route: string; method: string; count: number; avg_ms: number; errors: number }[];
  latency_series: LatencyPoint[];
  uptime_seconds: number;
  memory_rss_mb: number;
  tasks_open: number;
  tasks_done: number;
}

export function createMetricsRegistry(): ObservabilityRegistry {
  const register = new client.Registry();
  register.setDefaultLabels({
    service: SERVICE_METADATA.service,
    student_id: SERVICE_METADATA.student_id,
  });

  client.collectDefaultMetrics({
    register,
    prefix: 'taskflow_',
  });

  const httpRequestsTotal = new client.Counter({
    name: 'taskflow_http_requests_total',
    help: 'Total number of HTTP requests handled by TaskFlow API',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
  });

  const httpRequestDuration = new client.Histogram({
    name: 'taskflow_http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
    registers: [register],
  });

  const httpErrorsTotal = new client.Counter({
    name: 'taskflow_http_errors_total',
    help: 'Total number of HTTP error responses (4xx and 5xx)',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
  });

  const tasksGauge = new client.Gauge({
    name: 'taskflow_tasks_total',
    help: 'Current number of tasks stored in TaskFlow API grouped by status',
    labelNames: ['status'],
    registers: [register],
  });

  const samples: LatencyPoint[] = [];
  let seq = 1;
  const maxSamples = 60;

  let totalRequests = 0;
  let totalErrors4xx = 0;
  let totalErrors5xx = 0;
  let durationSumMs = 0;
  const statusGroups = new Map<string, number>([
    ['2xx', 0],
    ['4xx', 0],
    ['5xx', 0],
  ]);
  const routeStats = new Map<string, { route: string; method: string; count: number; totalMs: number; errors: number }>();

  function recordRequest(sample: Omit<LatencyPoint, 'seq' | 'timestamp'>): void {
    const statusStr = String(sample.status_code);
    httpRequestsTotal.inc({
      method: sample.method,
      route: sample.route,
      status_code: statusStr,
    });
    httpRequestDuration.observe(
      {
        method: sample.method,
        route: sample.route,
        status_code: statusStr,
      },
      sample.duration_ms / 1000
    );

    if (sample.status_code >= 400) {
      httpErrorsTotal.inc({
        method: sample.method,
        route: sample.route,
        status_code: statusStr,
      });
    }

    totalRequests += 1;
    durationSumMs += sample.duration_ms;

    if (sample.status_code >= 500) {
      totalErrors5xx += 1;
      statusGroups.set('5xx', (statusGroups.get('5xx') ?? 0) + 1);
    } else if (sample.status_code >= 400) {
      totalErrors4xx += 1;
      statusGroups.set('4xx', (statusGroups.get('4xx') ?? 0) + 1);
    } else {
      statusGroups.set('2xx', (statusGroups.get('2xx') ?? 0) + 1);
    }

    const key = `${sample.method} ${sample.route}`;
    const existing = routeStats.get(key) ?? {
      route: sample.route,
      method: sample.method,
      count: 0,
      totalMs: 0,
      errors: 0,
    };
    existing.count += 1;
    existing.totalMs += sample.duration_ms;
    if (sample.status_code >= 400) existing.errors += 1;
    routeStats.set(key, existing);

    samples.push({
      seq: seq++,
      timestamp: new Date().toISOString(),
      ...sample,
    });
    if (samples.length > maxSamples) {
      samples.shift();
    }
  }

  async function getSummary(openTasks: number, doneTasks: number): Promise<ObservabilitySummary> {
    tasksGauge.set({ status: 'open' }, openTasks);
    tasksGauge.set({ status: 'done' }, doneTasks);

    const sortedDurations = samples.map((s) => s.duration_ms).sort((a, b) => a - b);
    const p95Index = sortedDurations.length > 0 ? Math.min(sortedDurations.length - 1, Math.floor(sortedDurations.length * 0.95)) : 0;
    const p95Ms = sortedDurations[p95Index] ?? 0;

    return {
      total_requests: totalRequests,
      total_errors_4xx: totalErrors4xx,
      total_errors_5xx: totalErrors5xx,
      avg_duration_ms: totalRequests > 0 ? Number((durationSumMs / totalRequests).toFixed(2)) : 0,
      p95_duration_ms: Number(p95Ms.toFixed(2)),
      status_breakdown: Array.from(statusGroups.entries()).map(([status_group, count]) => ({
        status_group,
        count,
      })),
      route_breakdown: Array.from(routeStats.values())
        .map((r) => ({
          route: r.route,
          method: r.method,
          count: r.count,
          avg_ms: Number((r.totalMs / r.count).toFixed(2)),
          errors: r.errors,
        }))
        .sort((a, b) => b.count - a.count),
      latency_series: [...samples],
      uptime_seconds: Math.floor(process.uptime()),
      memory_rss_mb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
      tasks_open: openTasks,
      tasks_done: doneTasks,
    };
  }

  function resetSamples(): void {
    samples.length = 0;
    seq = 1;
    totalRequests = 0;
    totalErrors4xx = 0;
    totalErrors5xx = 0;
    durationSumMs = 0;
    statusGroups.set('2xx', 0);
    statusGroups.set('4xx', 0);
    statusGroups.set('5xx', 0);
    routeStats.clear();
  }

  return {
    register,
    httpRequestsTotal,
    httpRequestDuration,
    httpErrorsTotal,
    tasksGauge,
    recordRequest,
    getSummary,
    resetSamples,
  };
}
