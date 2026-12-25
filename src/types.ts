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

export interface HealthPayload {
  status: string;
  service: string;
  version: string;
  student: string;
  student_id: string;
  course: string;
  timestamp: string;
  uptime_seconds: number;
  memory_rss_mb: number;
  tasks: { open: number; done: number; total: number };
}

export interface LatencyPoint {
  seq: number;
  timestamp: string;
  route: string;
  method: string;
  status_code: number;
  duration_ms: number;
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

export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  id: number;
  timestamp: string;
  level: LogLevel;
  service: string;
  student: string;
  student_id: string;
  message: string;
  method?: string;
  route?: string;
  status_code?: number;
  duration_ms?: number;
  task_id?: string;
  error_code?: string;
}

export interface ConfigCatalogItem {
  id: string;
  label: string;
  path: string;
  phase: 'Packaging' | 'CI/CD' | 'Monitoring' | 'Logging' | 'Testing' | 'Documentation';
  summaryTr: string;
  keyLines: { line: string; noteTr: string }[];
}

export type NavTab = 'tasks' | 'metrics' | 'logs' | 'configs' | 'submission';
