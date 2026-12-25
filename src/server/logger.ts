import fs from 'node:fs';
import path from 'node:path';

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

export const SERVICE_METADATA = {
  service: 'taskflow-api',
  version: '1.0.0',
  student: 'Serdar Bolelli',
  student_id: '20232022946',
  course: 'ESOF401',
  university: 'Istanbul Nisantasi University',
  github_repo: 'https://github.com/SerdarBolelli/esof401-taskflow',
} as const;

const MAX_BUFFER = 300;
let nextLogId = 1;
const logBuffer: StructuredLogEntry[] = [];

const logFileEnv = process.env.LOG_FILE?.trim();
let resolvedLogFile: string | null = null;
if (logFileEnv) {
  const safeBase = path.resolve(process.cwd(), 'logs');
  const candidate = path.resolve(process.cwd(), logFileEnv);
  if (candidate.startsWith(safeBase + path.sep)) {
    fs.mkdirSync(path.dirname(candidate), { recursive: true });
    resolvedLogFile = candidate;
  }
}

export function writeLog(
  level: LogLevel,
  message: string,
  meta: Omit<Partial<StructuredLogEntry>, 'id' | 'timestamp' | 'level' | 'service' | 'student' | 'student_id' | 'message'> = {}
): StructuredLogEntry {
  const entry: StructuredLogEntry = {
    id: nextLogId++,
    timestamp: new Date().toISOString(),
    level,
    service: SERVICE_METADATA.service,
    student: SERVICE_METADATA.student,
    student_id: SERVICE_METADATA.student_id,
    message,
    ...meta,
  };

  logBuffer.unshift(entry);
  if (logBuffer.length > MAX_BUFFER) {
    logBuffer.length = MAX_BUFFER;
  }

  const line = JSON.stringify(entry);
  if (process.env.SILENT_LOGS !== 'true') {
    if (level === 'error') {
      process.stderr.write(line + '\n');
    } else {
      process.stdout.write(line + '\n');
    }
  }

  if (resolvedLogFile) {
    fs.appendFile(resolvedLogFile, line + '\n', () => {
      // Best-effort append so log shipping never crashes request handling.
    });
  }

  return entry;
}

export function getLogs(options: { level?: string; search?: string; limit?: number } = {}): StructuredLogEntry[] {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), MAX_BUFFER);
  const levelFilter = options.level && ['info', 'warn', 'error'].includes(options.level)
    ? options.level
    : null;
  const searchLower = options.search?.trim().toLowerCase() || '';

  return logBuffer
    .filter((entry) => {
      if (levelFilter && entry.level !== levelFilter) return false;
      if (!searchLower) return true;
      return JSON.stringify(entry).toLowerCase().includes(searchLower);
    })
    .slice(0, limit);
}

export function clearLogs(): void {
  logBuffer.length = 0;
  nextLogId = 1;
}
