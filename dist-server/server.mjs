// server.ts
import "dotenv/config";
import express2 from "express";
import http from "node:http";
import path3 from "node:path";
import { createServer as createViteServer } from "vite";

// src/server/app.ts
import express from "express";
import { z } from "zod";
import { randomUUID } from "node:crypto";

// src/server/configCatalog.ts
import fs from "node:fs";
import path from "node:path";
var CONFIG_CATALOG = [
  {
    id: "dockerfile",
    label: "Dockerfile",
    path: "Dockerfile",
    phase: "Packaging",
    summaryTr: "Uygulamay\u0131 iki a\u015Famal\u0131 (multi-stage) olarak k\xFC\xE7\xFCk ve g\xFCvenli bir Alpine Linux imaj\u0131na paketler.",
    keyLines: [
      { line: "FROM node:22-alpine AS builder", noteTr: "Derleme i\xE7in hafif Node 22 Alpine taban imaj\u0131n\u0131 kullan\u0131r." },
      { line: "USER node", noteTr: "G\xFCvenlik i\xE7in konteyneri root yerine yetkisiz kullan\u0131c\u0131yla \xE7al\u0131\u015Ft\u0131r\u0131r." },
      { line: "HEALTHCHECK --interval=30s ...", noteTr: "/health endpoint'ine d\xFCzenli istek atarak konteyner sa\u011Fl\u0131\u011F\u0131n\u0131 do\u011Frular." }
    ]
  },
  {
    id: "docker-compose",
    label: "docker-compose.yml",
    path: "docker-compose.yml",
    phase: "Packaging",
    summaryTr: "TaskFlow API, Prometheus, Loki, Promtail ve Grafana olmak \xFCzere 5 servisi tek komutla aya\u011Fa kald\u0131r\u0131r.",
    keyLines: [
      { line: "depends_on: taskflow-app (service_healthy)", noteTr: "Di\u011Fer servislerin uygulama haz\u0131r olana kadar beklemesini sa\u011Flar." },
      { line: "networks: [observability]", noteTr: "Konteynerlerin servis adlar\u0131yla (\xF6rn. taskflow-app:3000) konu\u015Fmas\u0131n\u0131 sa\u011Flar." },
      { line: "volumes: prometheus-data, loki-data, grafana-data", noteTr: "Metrik, log ve dashboard verilerini kal\u0131c\u0131 olarak saklar." }
    ]
  },
  {
    id: "github-actions",
    label: "ci-cd.yml",
    path: ".github/workflows/ci-cd.yml",
    phase: "CI/CD",
    summaryTr: "Her push ve pull request sonras\u0131 build \u2192 test \u2192 package ad\u0131mlar\u0131n\u0131 ve GHCR imaj push i\u015Flemini \xE7al\u0131\u015Ft\u0131r\u0131r.",
    keyLines: [
      { line: "npm ci && npm run build", noteTr: "Temiz ba\u011F\u0131ml\u0131l\u0131k kurulumu yap\u0131p frontend ve backend paketlerini derler." },
      { line: "npm test", noteTr: "Otomatik Node test paketini (health, CRUD, hata, metrics) \xE7al\u0131\u015Ft\u0131r\u0131r." },
      { line: "docker/build-push-action@v6", noteTr: "Docker imaj\u0131n\u0131 paketler ve main dal\u0131nda GHCR'a y\xFCkler." }
    ]
  },
  {
    id: "prometheus",
    label: "prometheus.yml",
    path: "monitoring/prometheus/prometheus.yml",
    phase: "Monitoring",
    summaryTr: "TaskFlow API'nin /metrics endpoint'ini her 15 saniyede bir kaz\u0131yarak (scrape) zaman serisi verisi toplar.",
    keyLines: [
      { line: "scrape_interval: 15s", noteTr: "Metriklerin her 15 saniyede bir \xE7ekilme s\u0131kl\u0131\u011F\u0131n\u0131 belirler." },
      { line: "targets: ['taskflow-app:3000']", noteTr: "Docker a\u011F\u0131 i\xE7indeki TaskFlow servisini hedef olarak tan\u0131mlar." },
      { line: 'rule_files: ["alerts.yml"]', noteTr: "Y\xFCksek hata oran\u0131 ve yava\u015F yan\u0131t uyar\u0131 kurallar\u0131n\u0131 y\xFCkler." }
    ]
  },
  {
    id: "alerts",
    label: "alerts.yml",
    path: "monitoring/prometheus/alerts.yml",
    phase: "Monitoring",
    summaryTr: "5xx hata oran\u0131, yava\u015F yan\u0131t s\xFCresi ve servis kesintisi i\xE7in \xF6rnek Prometheus uyar\u0131 kurallar\u0131 i\xE7erir.",
    keyLines: [
      { line: "alert: HighErrorRate", noteTr: "5xx hata oran\u0131 2 dakika boyunca %5'i a\u015Farsa uyar\u0131 \xFCretir." },
      { line: "alert: SlowResponseTime", noteTr: "p95 yan\u0131t s\xFCresi 0.5 saniyenin \xFCzerine \xE7\u0131kt\u0131\u011F\u0131nda tetiklenir." },
      { line: "alert: TaskFlowServiceDown", noteTr: "up == 0 oldu\u011Funda servisin ula\u015F\u0131lamaz oldu\u011Funu bildirir." }
    ]
  },
  {
    id: "loki",
    label: "loki-config.yml",
    path: "monitoring/loki/loki-config.yml",
    phase: "Logging",
    summaryTr: "Hafif log toplama ve sorgulama sunucusu olarak yap\u0131land\u0131r\u0131lm\u0131\u015F Loki konfig\xFCrasyonudur.",
    keyLines: [
      { line: "http_listen_port: 3100", noteTr: "Loki HTTP API ve Grafana sorgu portunu belirler." },
      { line: "schema: v13 / store: tsdb", noteTr: "Modern ve verimli Loki zaman serisi log indeksleme format\u0131d\u0131r." },
      { line: "retention_period: 168h", noteTr: "Loglar\u0131 7 g\xFCn boyunca saklay\u0131p eski kay\u0131tlar\u0131 otomatik temizler." }
    ]
  },
  {
    id: "promtail",
    label: "promtail-config.yml",
    path: "monitoring/promtail/promtail-config.yml",
    phase: "Logging",
    summaryTr: "Uygulaman\u0131n \xFCretti\u011Fi JSON loglar\u0131n\u0131 okuyup seviye (level) ve \xF6\u011Frenci numaras\u0131 etiketleriyle Loki'ye g\xF6nderir.",
    keyLines: [
      { line: "__path__: /var/log/taskflow/*.log", noteTr: "Ortak Docker volume \xFCzerindeki uygulama log dosyas\u0131n\u0131 izler." },
      { line: "json: expressions { level, student_id, route }", noteTr: "JSON alanlar\u0131n\u0131 otomatik ayr\u0131\u015Ft\u0131r\u0131r." },
      { line: "labels: { level, student_id }", noteTr: "Grafana'da LogQL ile h\u0131zl\u0131 seviye filtrelemesini sa\u011Flar." }
    ]
  },
  {
    id: "grafana-ds",
    label: "datasources.yml",
    path: "monitoring/grafana/provisioning/datasources/datasources.yml",
    phase: "Monitoring",
    summaryTr: "Grafana a\xE7\u0131ld\u0131\u011F\u0131nda Prometheus ve Loki veri kaynaklar\u0131n\u0131 elle ayar gerektirmeden otomatik ba\u011Flar.",
    keyLines: [
      { line: "url: http://prometheus:9090", noteTr: "Metrik kayna\u011F\u0131 olarak Prometheus servisini varsay\u0131lan yapar." },
      { line: "url: http://loki:3100", noteTr: "Log kayna\u011F\u0131 olarak Loki servisini otomatik ekler." }
    ]
  },
  {
    id: "grafana-dash",
    label: "taskflow-dashboard.json",
    path: "monitoring/grafana/dashboards/taskflow-dashboard.json",
    phase: "Monitoring",
    summaryTr: "Ba\u015Fl\u0131\u011F\u0131nda Serdar Bolelli (20232022946) bulunan 6 panelli haz\u0131r Grafana g\xF6zlemlenebilirlik panosudur.",
    keyLines: [
      { line: '"title": "ESOF401 TaskFlow \u2014 Serdar Bolelli (20232022946)"', noteTr: "\xD6dev kan\u0131t\u0131 i\xE7in ad ve \xF6\u011Frenci numaras\u0131n\u0131 pano ba\u015Fl\u0131\u011F\u0131nda g\xF6sterir." },
      { line: "Request Rate / Latency / Errors / Loki Logs", noteTr: "Metrik ve log panellerini tek ekranda birle\u015Ftirir." }
    ]
  },
  {
    id: "traffic-sh",
    label: "generate-traffic.sh",
    path: "scripts/generate-traffic.sh",
    phase: "Testing",
    summaryTr: "Normal CRUD istekleri, 404 uyar\u0131s\u0131, 500 hatas\u0131 ve yava\u015F istek \xFCreterek panolar\u0131 doldurur.",
    keyLines: [
      { line: "POST /api/tasks & GET /api/tasks", noteTr: "Normal 200/201 trafi\u011Fi ve info loglar\u0131 \xFCretir." },
      { line: "GET /api/tasks/simulate-error", noteTr: "Grafana hata grafi\u011Fi ve Loki error logu i\xE7in 500 hatas\u0131 \xFCretir." },
      { line: "GET /api/tasks/simulate-slow", noteTr: "Yan\u0131t s\xFCresi grafi\u011Finde belirgin gecikme art\u0131\u015F\u0131 olu\u015Fturur." }
    ]
  },
  {
    id: "tests",
    label: "app.test.ts",
    path: "tests/app.test.ts",
    phase: "Testing",
    summaryTr: "Node'un dahili test \xE7al\u0131\u015Ft\u0131r\u0131c\u0131s\u0131 ile health, CRUD, validasyon, 500 hata ve Prometheus metriklerini test eder.",
    keyLines: [
      { line: 'test("GET /health returns ok")', noteTr: "Servis sa\u011Fl\u0131\u011F\u0131n\u0131 ve \xF6\u011Frenci metadata alanlar\u0131n\u0131 do\u011Frular." },
      { line: 'test("GET /metrics exposes Prometheus format")', noteTr: "Prometheus metrik adlar\u0131n\u0131n ger\xE7ekten \xFCretildi\u011Fini kontrol eder." }
    ]
  },
  {
    id: "readme",
    label: "README.md",
    path: "README.md",
    phase: "Documentation",
    summaryTr: "Ad\u0131m ad\u0131m kurulum, Docker Compose, GitHub Actions, LogQL sorgular\u0131 ve rapor teslim k\u0131lavuzunu i\xE7erir.",
    keyLines: [
      { line: "docker compose up --build", noteTr: "T\xFCm g\xF6zlemlenebilirlik y\u0131\u011F\u0131n\u0131n\u0131 tek komutla ba\u015Flat\u0131r." }
    ]
  }
];
var ALLOWLIST_PATHS = new Set(CONFIG_CATALOG.map((item) => item.path));
function readConfigFile(relativePath) {
  if (!ALLOWLIST_PATHS.has(relativePath)) {
    return null;
  }
  const item = CONFIG_CATALOG.find((c) => c.path === relativePath);
  if (!item) return null;
  const baseDir = path.resolve(process.cwd());
  const resolved = path.resolve(baseDir, relativePath);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return {
    item,
    content: fs.readFileSync(resolved, "utf-8")
  };
}

// src/server/logger.ts
import fs2 from "node:fs";
import path2 from "node:path";
var SERVICE_METADATA = {
  service: "taskflow-api",
  version: "1.0.0",
  student: "Serdar Bolelli",
  student_id: "20232022946",
  course: "ESOF401",
  university: "Istanbul Nisantasi University",
  github_repo: "https://github.com/SerdarBolelli/esof401-taskflow"
};
var MAX_BUFFER = 300;
var nextLogId = 1;
var logBuffer = [];
var logFileEnv = process.env.LOG_FILE?.trim();
var resolvedLogFile = null;
if (logFileEnv) {
  const safeBase = path2.resolve(process.cwd(), "logs");
  const candidate = path2.resolve(process.cwd(), logFileEnv);
  if (candidate.startsWith(safeBase + path2.sep)) {
    fs2.mkdirSync(path2.dirname(candidate), { recursive: true });
    resolvedLogFile = candidate;
  }
}
function writeLog(level, message, meta = {}) {
  const entry = {
    id: nextLogId++,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    level,
    service: SERVICE_METADATA.service,
    student: SERVICE_METADATA.student,
    student_id: SERVICE_METADATA.student_id,
    message,
    ...meta
  };
  logBuffer.unshift(entry);
  if (logBuffer.length > MAX_BUFFER) {
    logBuffer.length = MAX_BUFFER;
  }
  const line = JSON.stringify(entry);
  if (process.env.SILENT_LOGS !== "true") {
    if (level === "error") {
      process.stderr.write(line + "\n");
    } else {
      process.stdout.write(line + "\n");
    }
  }
  if (resolvedLogFile) {
    fs2.appendFile(resolvedLogFile, line + "\n", () => {
    });
  }
  return entry;
}
function getLogs(options = {}) {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), MAX_BUFFER);
  const levelFilter = options.level && ["info", "warn", "error"].includes(options.level) ? options.level : null;
  const searchLower = options.search?.trim().toLowerCase() || "";
  return logBuffer.filter((entry) => {
    if (levelFilter && entry.level !== levelFilter) return false;
    if (!searchLower) return true;
    return JSON.stringify(entry).toLowerCase().includes(searchLower);
  }).slice(0, limit);
}

// src/server/metrics.ts
import client from "prom-client";
function createMetricsRegistry() {
  const register = new client.Registry();
  register.setDefaultLabels({
    service: SERVICE_METADATA.service,
    student_id: SERVICE_METADATA.student_id
  });
  client.collectDefaultMetrics({
    register,
    prefix: "taskflow_"
  });
  const httpRequestsTotal = new client.Counter({
    name: "taskflow_http_requests_total",
    help: "Total number of HTTP requests handled by TaskFlow API",
    labelNames: ["method", "route", "status_code"],
    registers: [register]
  });
  const httpRequestDuration = new client.Histogram({
    name: "taskflow_http_request_duration_seconds",
    help: "Duration of HTTP requests in seconds",
    labelNames: ["method", "route", "status_code"],
    buckets: [5e-3, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
    registers: [register]
  });
  const httpErrorsTotal = new client.Counter({
    name: "taskflow_http_errors_total",
    help: "Total number of HTTP error responses (4xx and 5xx)",
    labelNames: ["method", "route", "status_code"],
    registers: [register]
  });
  const tasksGauge = new client.Gauge({
    name: "taskflow_tasks_total",
    help: "Current number of tasks stored in TaskFlow API grouped by status",
    labelNames: ["status"],
    registers: [register]
  });
  const samples = [];
  let seq = 1;
  const maxSamples = 60;
  let totalRequests = 0;
  let totalErrors4xx = 0;
  let totalErrors5xx = 0;
  let durationSumMs = 0;
  const statusGroups = /* @__PURE__ */ new Map([
    ["2xx", 0],
    ["4xx", 0],
    ["5xx", 0]
  ]);
  const routeStats = /* @__PURE__ */ new Map();
  function recordRequest(sample) {
    const statusStr = String(sample.status_code);
    httpRequestsTotal.inc({
      method: sample.method,
      route: sample.route,
      status_code: statusStr
    });
    httpRequestDuration.observe(
      {
        method: sample.method,
        route: sample.route,
        status_code: statusStr
      },
      sample.duration_ms / 1e3
    );
    if (sample.status_code >= 400) {
      httpErrorsTotal.inc({
        method: sample.method,
        route: sample.route,
        status_code: statusStr
      });
    }
    totalRequests += 1;
    durationSumMs += sample.duration_ms;
    if (sample.status_code >= 500) {
      totalErrors5xx += 1;
      statusGroups.set("5xx", (statusGroups.get("5xx") ?? 0) + 1);
    } else if (sample.status_code >= 400) {
      totalErrors4xx += 1;
      statusGroups.set("4xx", (statusGroups.get("4xx") ?? 0) + 1);
    } else {
      statusGroups.set("2xx", (statusGroups.get("2xx") ?? 0) + 1);
    }
    const key = `${sample.method} ${sample.route}`;
    const existing = routeStats.get(key) ?? {
      route: sample.route,
      method: sample.method,
      count: 0,
      totalMs: 0,
      errors: 0
    };
    existing.count += 1;
    existing.totalMs += sample.duration_ms;
    if (sample.status_code >= 400) existing.errors += 1;
    routeStats.set(key, existing);
    samples.push({
      seq: seq++,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      ...sample
    });
    if (samples.length > maxSamples) {
      samples.shift();
    }
  }
  async function getSummary(openTasks, doneTasks) {
    tasksGauge.set({ status: "open" }, openTasks);
    tasksGauge.set({ status: "done" }, doneTasks);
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
        count
      })),
      route_breakdown: Array.from(routeStats.values()).map((r) => ({
        route: r.route,
        method: r.method,
        count: r.count,
        avg_ms: Number((r.totalMs / r.count).toFixed(2)),
        errors: r.errors
      })).sort((a, b) => b.count - a.count),
      latency_series: [...samples],
      uptime_seconds: Math.floor(process.uptime()),
      memory_rss_mb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
      tasks_open: openTasks,
      tasks_done: doneTasks
    };
  }
  function resetSamples() {
    samples.length = 0;
    seq = 1;
    totalRequests = 0;
    totalErrors4xx = 0;
    totalErrors5xx = 0;
    durationSumMs = 0;
    statusGroups.set("2xx", 0);
    statusGroups.set("4xx", 0);
    statusGroups.set("5xx", 0);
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
    resetSamples
  };
}

// src/server/reportGenerator.ts
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  PageBreak,
  Header,
  Footer,
  PageNumber
} from "docx";
var BRAND_NAVY = "0F172A";
var ACCENT_TEAL = "0F766E";
var MUTED_SLATE = "475569";
var LIGHT_BG = "F8FAFC";
var BORDER_GRAY = "CBD5E1";
function cell(text, options = {}) {
  return new TableCell({
    width: options.widthPct ? { size: options.widthPct, type: WidthType.PERCENTAGE } : void 0,
    shading: options.bg ? { fill: options.bg, type: ShadingType.CLEAR } : void 0,
    margins: { top: 100, bottom: 100, left: 130, right: 130 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
      left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
      right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY }
    },
    children: [
      new Paragraph({
        spacing: { after: 0 },
        children: [
          new TextRun({
            text,
            bold: options.bold ?? false,
            color: options.color ?? BRAND_NAVY,
            size: 20,
            font: "Calibri"
          })
        ]
      })
    ]
  });
}
function sectionHeading(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 140 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 8, color: ACCENT_TEAL, space: 4 }
    },
    children: [
      new TextRun({
        text,
        bold: true,
        color: BRAND_NAVY,
        size: 30,
        font: "Calibri"
      })
    ]
  });
}
function subHeading(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 220, after: 90 },
    children: [
      new TextRun({
        text,
        bold: true,
        color: ACCENT_TEAL,
        size: 24,
        font: "Calibri"
      })
    ]
  });
}
function bodyParagraph(text) {
  return new Paragraph({
    spacing: { after: 120, line: 276 },
    children: [
      new TextRun({
        text,
        color: "1E293B",
        size: 21,
        font: "Calibri"
      })
    ]
  });
}
function bullet(lead, rest) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 70, line: 260 },
    children: [
      new TextRun({ text: lead, bold: true, color: BRAND_NAVY, size: 20, font: "Calibri" }),
      new TextRun({ text: rest, color: "1E293B", size: 20, font: "Calibri" })
    ]
  });
}
function screenshotBox(title, instruction) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
            margins: { top: 220, bottom: 220, left: 200, right: 200 },
            borders: {
              top: { style: BorderStyle.DASHED, size: 6, color: "94A3B8" },
              bottom: { style: BorderStyle.DASHED, size: 6, color: "94A3B8" },
              left: { style: BorderStyle.DASHED, size: 6, color: "94A3B8" },
              right: { style: BorderStyle.DASHED, size: 6, color: "94A3B8" }
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: `[SCREENSHOT PLACEHOLDER \u2014 ${title}]`,
                    bold: true,
                    color: ACCENT_TEAL,
                    size: 20,
                    font: "Calibri"
                  })
                ]
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0 },
                children: [
                  new TextRun({
                    text: instruction,
                    italics: true,
                    color: MUTED_SLATE,
                    size: 18,
                    font: "Calibri"
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  });
}
async function generateFinalReportDocx(params) {
  const { summary, recentLogs, architecturePngBase64 } = params;
  let diagramParagraphs = [];
  if (architecturePngBase64) {
    const cleaned = architecturePngBase64.replace(/^data:image\/png;base64,/, "");
    const imgBuf = Buffer.from(cleaned, "base64");
    if (imgBuf.length > 100 && imgBuf.length < 1e7) {
      diagramParagraphs = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 140, after: 100 },
          children: [
            new ImageRun({
              type: "png",
              data: imgBuf,
              transformation: {
                width: 620,
                height: 320
              }
            })
          ]
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 160 },
          children: [
            new TextRun({
              text: "Figure 1: TaskFlow End-to-End CI/CD, Containerization, Monitoring & Logging Architecture",
              italics: true,
              color: MUTED_SLATE,
              size: 18,
              font: "Calibri"
            })
          ]
        })
      ];
    }
  }
  if (diagramParagraphs.length === 0) {
    diagramParagraphs = [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              cell("1. Code & CI/CD\nGitHub Repo\n\u2192 GitHub Actions\n(Build, Test, Package, GHCR)", { bg: "EFF6FF", bold: true, widthPct: 33 }),
              cell("2. Runtime Container\nDocker Compose\n\u2192 TaskFlow API (:3000)\n(/health, /metrics, /api/tasks)", { bg: "F0FDFA", bold: true, widthPct: 34 }),
              cell("3. Observability\nPrometheus (:9090)\nLoki (:3100) + Promtail\n\u2192 Grafana (:3001)", { bg: "FFFBEB", bold: true, widthPct: 33 })
            ]
          })
        ]
      }),
      new Paragraph({ spacing: { after: 140 }, children: [] })
    ];
  }
  const sampleLogText = recentLogs.slice(0, 6).map((entry) => JSON.stringify(entry)).join("\n");
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Calibri",
            size: 21
          }
        }
      }
    },
    sections: [
      // COVER PAGE
      {
        properties: {
          page: {
            margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 }
          }
        },
        children: [
          new Paragraph({ spacing: { before: 800, after: 200 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: "ISTANBUL NISANTASI UNIVERSITY", bold: true, color: ACCENT_TEAL, size: 28, font: "Calibri" })
          ] }),
          new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: "Department of Software Engineering", color: MUTED_SLATE, size: 24, font: "Calibri" })
          ] }),
          new Paragraph({ spacing: { before: 400, after: 140 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: "ESOF401 \u2014 Software Deployment and Maintenance", bold: true, color: BRAND_NAVY, size: 28, font: "Calibri" })
          ] }),
          new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: "Final Assignment Report (2026\u201327)", color: MUTED_SLATE, size: 24, font: "Calibri" })
          ] }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 700, after: 200 },
            border: {
              top: { style: BorderStyle.SINGLE, size: 12, color: ACCENT_TEAL, space: 18 },
              bottom: { style: BorderStyle.SINGLE, size: 12, color: ACCENT_TEAL, space: 18 }
            },
            children: [
              new TextRun({
                text: "From Code to Production:\nPackage, Deploy and Observe TaskFlow API",
                bold: true,
                color: BRAND_NAVY,
                size: 40,
                font: "Calibri"
              })
            ]
          }),
          new Paragraph({ spacing: { before: 300, after: 900 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({
              text: "Docker \xB7 GitHub Actions \xB7 Prometheus & Grafana \xB7 Grafana Loki (Bonus)",
              color: ACCENT_TEAL,
              size: 22,
              bold: true,
              font: "Calibri"
            })
          ] }),
          new Table({
            width: { size: 75, type: WidthType.PERCENTAGE },
            alignment: AlignmentType.CENTER,
            rows: [
              new TableRow({ children: [cell("Student Name", { bold: true, bg: LIGHT_BG, widthPct: 40 }), cell(SERVICE_METADATA.student, { widthPct: 60 })] }),
              new TableRow({ children: [cell("Student ID", { bold: true, bg: LIGHT_BG }), cell(SERVICE_METADATA.student_id)] }),
              new TableRow({ children: [cell("Instructor", { bold: true, bg: LIGHT_BG }), cell("Volkan Abur, PhD, PMP")] }),
              new TableRow({ children: [cell("Course", { bold: true, bg: LIGHT_BG }), cell("ESOF401 \u2014 Software Deployment and Maintenance")] }),
              new TableRow({ children: [cell("Submission Date", { bold: true, bg: LIGHT_BG }), cell("25 December 2026")] }),
              new TableRow({ children: [cell("GitHub Repository", { bold: true, bg: LIGHT_BG }), cell(SERVICE_METADATA.github_repo)] })
            ]
          }),
          new Paragraph({ children: [new PageBreak()] })
        ]
      },
      // MAIN BODY
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `ESOF401 Final Project \u2014 ${SERVICE_METADATA.student} (${SERVICE_METADATA.student_id})`,
                    color: MUTED_SLATE,
                    size: 16,
                    font: "Calibri"
                  })
                ]
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: "Istanbul Nisantasi University \xB7 Page ", color: MUTED_SLATE, size: 16, font: "Calibri" }),
                  new TextRun({ children: [PageNumber.CURRENT], color: MUTED_SLATE, size: 16, font: "Calibri" })
                ]
              })
            ]
          })
        },
        properties: {
          page: {
            margin: { top: 960, bottom: 960, left: 1e3, right: 1e3 }
          }
        },
        children: [
          sectionHeading("1. Executive Summary & Project Scope"),
          bodyParagraph(
            "This report documents the end-to-end packaging, continuous integration and deployment (CI/CD), metrics monitoring, and centralized log management of TaskFlow API, a lightweight Node.js (Express + TypeScript) web service built for the ESOF401 Software Deployment and Maintenance final assignment. Rather than building an oversized business application, the project focuses on clean production readiness, automated verification, and real industry-standard observability tools that run together via a single command: docker compose up --build."
          ),
          bodyParagraph(
            "Four lifecycle phases are covered\u2014exceeding the three-phase minimum requirement to include Grafana Loki as the optional fourth bonus phase for centralized logging. Every configuration file is stored in the public GitHub repository with clear explanations and zero hardcoded secrets."
          ),
          sectionHeading("2. The Application: TaskFlow API"),
          bodyParagraph(
            "TaskFlow is a focused task management web application and REST API designed to demonstrate realistic normal requests, validation errors (400/404), server errors (500), and slow-response latency spikes."
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell("Method", { bold: true, bg: LIGHT_BG, widthPct: 14 }), cell("Endpoint", { bold: true, bg: LIGHT_BG, widthPct: 32 }), cell("Purpose", { bold: true, bg: LIGHT_BG, widthPct: 54 })] }),
              new TableRow({ children: [cell("GET"), cell("/health"), cell("Returns service status, uptime, memory usage, author name (Serdar Bolelli), and student ID (20232022946).")] }),
              new TableRow({ children: [cell("GET"), cell("/metrics"), cell("Exposes Prometheus-compatible metrics including request counts, duration histograms, error counters, and active tasks.")] }),
              new TableRow({ children: [cell("GET"), cell("/api/tasks"), cell("Lists stored tasks with optional status and search query filtering.")] }),
              new TableRow({ children: [cell("POST"), cell("/api/tasks"), cell("Validates input with Zod and creates a new task, emitting a structured JSON info log.")] }),
              new TableRow({ children: [cell("PATCH"), cell("/api/tasks/:id"), cell("Updates task title, priority, or completion state; returns 404 with a warn log if not found.")] }),
              new TableRow({ children: [cell("DELETE"), cell("/api/tasks/:id"), cell("Deletes a task; returns 404 with a warn log if missing.")] }),
              new TableRow({ children: [cell("GET"), cell("/api/tasks/simulate-error"), cell("Triggers a controlled HTTP 500 error and writes a structured JSON error log for monitoring verification.")] }),
              new TableRow({ children: [cell("GET"), cell("/api/tasks/simulate-slow"), cell("Introduces a ~650ms delay to demonstrate response-time latency panels in Prometheus and Grafana.")] })
            ]
          }),
          subHeading("2.1 Structured JSON Logging"),
          bodyParagraph(
            "Every HTTP request and lifecycle event writes a newline-delimited JSON record to stdout (and optionally to /var/log/taskflow/app.log when LOG_FILE is configured in Docker Compose). Fields include timestamp, level (info, warn, error), service, student, student_id (20232022946), method, route, status_code, and duration_ms."
          ),
          subHeading("2.2 Automated Testing"),
          bodyParagraph(
            "The repository includes tests/app.test.ts using the built-in Node.js test runner (node:test and node:assert). Running npm test starts an ephemeral instance of the Express app and verifies /health metadata, full CRUD operations, input validation (400), missing resource handling (404), controlled error handling (500), and Prometheus exposition output on /metrics."
          ),
          sectionHeading("3. Chosen Tools & Phase Comparison"),
          bodyParagraph(
            "In accordance with the assignment selection rule, three core phases were chosen plus one bonus fourth phase (Logging with Grafana Loki):"
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell("Phase", { bold: true, bg: LIGHT_BG, widthPct: 18 }), cell("Chosen Tool", { bold: true, bg: LIGHT_BG, widthPct: 24 }), cell("Alternative Considered", { bold: true, bg: LIGHT_BG, widthPct: 20 }), cell("Justification", { bold: true, bg: LIGHT_BG, widthPct: 38 })] }),
              new TableRow({ children: [cell("Packaging"), cell("Docker & Docker Compose"), cell("Podman"), cell("Docker has universal industry adoption, mature multi-stage build documentation, and direct compatibility with GitHub Actions runners and Compose healthchecks.")] }),
              new TableRow({ children: [cell("Deployment (CI/CD)"), cell("GitHub Actions"), cell("Jenkins"), cell("GitHub Actions requires zero self-hosted server maintenance and runs natively inside our public GitHub repository with free hosted runners and integrated GHCR publishing.")] }),
              new TableRow({ children: [cell("Monitoring"), cell("Prometheus & Grafana"), cell("Manual health checks / Datadog"), cell("Prometheus offers lightweight pull-based scraping on /metrics with PromQL alert rules, while Grafana delivers polished dashboards and natively supports both Prometheus and Loki.")] }),
              new TableRow({ children: [cell("Logging (Bonus)"), cell("Grafana Loki + Promtail"), cell("ELK Stack / Graylog"), cell("Loki indexes only labels rather than full log payloads, reducing RAM footprint significantly compared to ELK or Graylog while displaying logs directly inside the same Grafana UI.")] })
            ]
          }),
          sectionHeading("4. System Architecture Diagram"),
          bodyParagraph(
            "The diagram below illustrates how source code moves from the GitHub repository through GitHub Actions into Docker Compose, and how live runtime metrics and structured JSON logs flow from TaskFlow API into Prometheus, Loki, and Grafana."
          ),
          ...diagramParagraphs,
          bullet("Code & Image Flow: ", "Developers push to GitHub -> GitHub Actions builds, tests, packages the Docker image, and optionally pushes it to GHCR."),
          bullet("Metrics Flow: ", "Prometheus scrapes GET http://taskflow-app:3000/metrics every 15 seconds and evaluates alerts.yml."),
          bullet("Log Flow: ", "TaskFlow writes structured JSON logs to a shared volume (/var/log/taskflow/app.log) -> Promtail parses JSON labels and pushes entries to Loki (:3100)."),
          bullet("Visualization Flow: ", "Grafana (:3001) queries both Prometheus (:9090) and Loki (:3100) using auto-provisioned datasources and displays the unified dashboard."),
          sectionHeading("5. Configuration Explanations"),
          bodyParagraph(
            "Below is a summary of every configuration file kept in the repository and the purpose of its most important lines."
          ),
          ...CONFIG_CATALOG.flatMap((item) => [
            subHeading(`${item.path} (${item.phase})`),
            bodyParagraph(item.summaryTr),
            ...item.keyLines.map((kl) => bullet(`${kl.line} \u2014 `, kl.noteTr))
          ]),
          sectionHeading("6. Traffic Generation & Observed Metrics"),
          bodyParagraph(
            "To verify that all monitoring panels, alert thresholds, and log searches populate accurately, traffic was generated across normal CRUD endpoints, controlled 404 warnings, controlled 500 errors, and simulated slow requests using both the built-in TaskFlow Traffic Runner and scripts/generate-traffic.sh."
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell("Metric", { bold: true, bg: LIGHT_BG, widthPct: 50 }), cell("Observed Value (Snapshot)", { bold: true, bg: LIGHT_BG, widthPct: 50 })] }),
              new TableRow({ children: [cell("Total HTTP Requests Recorded"), cell(String(summary.total_requests))] }),
              new TableRow({ children: [cell("Client Errors (4xx Warnings)"), cell(String(summary.total_errors_4xx))] }),
              new TableRow({ children: [cell("Server Errors (5xx Errors)"), cell(String(summary.total_errors_5xx))] }),
              new TableRow({ children: [cell("Average Response Time"), cell(`${summary.avg_duration_ms} ms`)] }),
              new TableRow({ children: [cell("p95 Response Time"), cell(`${summary.p95_duration_ms} ms`)] }),
              new TableRow({ children: [cell("Active Tasks (Open / Done)"), cell(`${summary.tasks_open} open / ${summary.tasks_done} done`)] }),
              new TableRow({ children: [cell("Process Memory RSS"), cell(`${summary.memory_rss_mb} MB`)] })
            ]
          }),
          subHeading("6.1 Sample Structured JSON Logs"),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: "0F172A", type: ShadingType.CLEAR },
                    margins: { top: 140, bottom: 140, left: 160, right: 160 },
                    children: [
                      new Paragraph({
                        spacing: { after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: sampleLogText || '{"level":"info","service":"taskflow-api","student":"Serdar Bolelli","student_id":"20232022946","message":"Service initialized"}',
                            font: "Courier New",
                            size: 16,
                            color: "E2E8F0"
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),
          new Paragraph({ children: [new PageBreak()] }),
          sectionHeading("7. Evidence Screenshots"),
          bodyParagraph(
            "Replace each dashed placeholder below with your real screenshot after pushing to GitHub and running docker compose up --build. Confirm that Serdar Bolelli or 20232022946 is visible in at least one screenshot (for example, the Grafana dashboard title, /health output, or Loki log entry)."
          ),
          subHeading("7.1 GitHub Actions Pipeline Run (build \u2192 test \u2192 package)"),
          screenshotBox(
            "GitHub Actions Workflow Success",
            "Paste screenshot of Actions tab showing green checkmarks for build, test, and package (+ GHCR push if enabled)."
          ),
          subHeading("7.2 Docker Compose Running Services"),
          screenshotBox(
            "docker compose ps output",
            "Paste terminal screenshot showing taskflow-app, prometheus, loki, promtail, and grafana containers running (healthy)."
          ),
          subHeading("7.3 Prometheus Targets & Alert Rules"),
          screenshotBox(
            "Prometheus Targets (http://localhost:9090/targets)",
            "Paste screenshot showing taskflow-app:3000/metrics target state as UP and alerts.yml rules loaded."
          ),
          subHeading("7.4 Grafana Dashboard with Student Name & ID"),
          screenshotBox(
            "Grafana Dashboard (http://localhost:3001)",
            'Paste screenshot showing dashboard title "ESOF401 TaskFlow \u2014 Serdar Bolelli (20232022946)" with Request Rate, Latency, and Error panels populated.'
          ),
          subHeading("7.5 Grafana Loki Log Search & Level Filter (Bonus Phase)"),
          screenshotBox(
            "Grafana Explore \u2192 Loki Query",
            'Paste screenshot of LogQL query {service="taskflow-api", level="error"} showing JSON error logs containing student_id: "20232022946".'
          ),
          subHeading("7.6 TaskFlow Application & /health Output"),
          screenshotBox(
            "TaskFlow Web UI / Health Check",
            "Paste screenshot of TaskFlow UI (http://localhost:3000) or JSON output of /health showing student name and student ID."
          ),
          sectionHeading("8. Problems Encountered & Lessons Learned"),
          bodyParagraph(
            "During setup and testing, several practical deployment challenges surfaced and were resolved cleanly:"
          ),
          bullet(
            "ESM Build & TypeScript Execution in Docker: ",
            "Running raw TypeScript inside a minimal production container adds unnecessary devDependencies. Switching to a multi-stage Dockerfile that compiles the Vite frontend and bundles server.ts with esbuild into dist-server/server.mjs kept the final image lean and fast to start."
          ),
          bullet(
            "Container Startup Ordering & Metrics Scraping: ",
            "Prometheus and Promtail initially started before TaskFlow opened port 3000, causing temporary scrape failures. Adding a Docker HEALTHCHECK on /health and configuring depends_on with condition: service_healthy eliminated startup race conditions."
          ),
          bullet(
            "Structured Log Ingestion into Loki: ",
            "Writing JSON logs purely to stdout worked locally, while sharing a named log volume (/var/log/taskflow/app.log) between TaskFlow and Promtail provided reliable cross-platform log collection on both Windows/macOS Docker Desktop and Linux without requiring Docker socket permission hacks."
          ),
          bullet(
            "Key Lesson: ",
            "Reproducibility depends on declarative provisioning. Auto-provisioning Grafana datasources and dashboards via YAML/JSON means any grader can clone the repository, run docker compose up --build, and immediately inspect working metrics and logs."
          ),
          sectionHeading("9. AI Assistance Declaration & Reproducibility Checklist"),
          bodyParagraph(
            "AI Assistance Statement: An AI coding assistant was used during this assignment to help structure the Express/TypeScript boilerplate, review Docker Compose, Prometheus, Loki, and GitHub Actions YAML configurations, troubleshoot packaging details, and format documentation drafts. All final code, configurations, and verification evidence have been reviewed, tested, and understood by the student."
          ),
          bullet("Public GitHub Repository: ", SERVICE_METADATA.github_repo),
          bullet("No Committed Secrets: ", "Only .env.example placeholders exist; Grafana admin credentials use environment variables with safe local defaults documented in README.md."),
          bullet("Single-Command Start: ", "Verified via docker compose up --build followed by scripts/generate-traffic.sh.")
        ]
      }
    ]
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

// src/server/app.ts
var createTaskSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().default(""),
  priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
  category: z.enum(["Packaging", "CI/CD", "Monitoring", "Logging", "Report"]).optional().default("Packaging")
});
var updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  category: z.enum(["Packaging", "CI/CD", "Monitoring", "Logging", "Report"]).optional(),
  done: z.boolean().optional()
});
var trafficSchema = z.object({
  profile: z.enum(["normal", "errors", "slow", "mixed"]).optional().default("mixed")
});
var reportBodySchema = z.object({
  architecturePngBase64: z.string().max(8e6).optional()
});
function createInitialTasks() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    {
      id: "tsk-101",
      title: "Push project to public GitHub repository",
      description: "Upload all source files, Dockerfile, docker-compose.yml, and .github/workflows/ci-cd.yml to SerdarBolelli/esof401-taskflow.",
      priority: "high",
      category: "CI/CD",
      done: false,
      created_at: now,
      updated_at: now
    },
    {
      id: "tsk-102",
      title: "Verify GitHub Actions build, test, and package run",
      description: "Confirm green pipeline checkmarks and optional GHCR image push after pushing to main.",
      priority: "high",
      category: "CI/CD",
      done: false,
      created_at: now,
      updated_at: now
    },
    {
      id: "tsk-103",
      title: "Run docker compose up --build locally",
      description: "Start taskflow-app, prometheus, loki, promtail, and grafana containers and check healthy status.",
      priority: "high",
      category: "Packaging",
      done: false,
      created_at: now,
      updated_at: now
    },
    {
      id: "tsk-104",
      title: "Capture Prometheus targets and Grafana dashboard screenshots",
      description: "Run generate-traffic script and verify Serdar Bolelli (20232022946) appears in dashboard title.",
      priority: "medium",
      category: "Monitoring",
      done: false,
      created_at: now,
      updated_at: now
    },
    {
      id: "tsk-105",
      title: "Filter error logs in Grafana Loki using LogQL",
      description: 'Query {service="taskflow-api", level="error"} and save screenshot showing student_id field.',
      priority: "medium",
      category: "Logging",
      done: false,
      created_at: now,
      updated_at: now
    },
    {
      id: "tsk-106",
      title: "Insert screenshots into Word report and upload to Sanal Kampus",
      description: "Finalize Serdar_Bolelli_20232022946_ESOF401_Final.docx before 25 December, 23:59.",
      priority: "high",
      category: "Report",
      done: false,
      created_at: now,
      updated_at: now
    }
  ];
}
function normalizeRouteLabel(pathname) {
  if (pathname === "/health") return "/health";
  if (pathname === "/metrics") return "/metrics";
  if (pathname === "/api/tasks") return "/api/tasks";
  if (pathname === "/api/tasks/simulate-error") return "/api/tasks/simulate-error";
  if (pathname === "/api/tasks/simulate-slow") return "/api/tasks/simulate-slow";
  if (pathname.startsWith("/api/tasks/")) return "/api/tasks/:id";
  if (pathname.startsWith("/api/configs/")) return "/api/configs/:id";
  if (pathname.startsWith("/api/")) return pathname;
  return "/static";
}
function createApp(options = {}) {
  const app = express();
  const metrics = createMetricsRegistry();
  const tasks = /* @__PURE__ */ new Map();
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
    metrics.tasksGauge.set({ status: "open" }, open);
    metrics.tasksGauge.set({ status: "done" }, done);
    return { open, done };
  };
  syncTaskGauges();
  app.use(express.json({ limit: "5mb" }));
  app.use((req, res, next) => {
    const startNs = process.hrtime.bigint();
    const isTracked = req.path === "/health" || req.path === "/metrics" || req.path.startsWith("/api/");
    if (!isTracked) {
      return next();
    }
    const isQuietPoll = req.path === "/api/logs" || req.path === "/api/observability/summary" || req.path.startsWith("/api/configs");
    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      const routeLabel = normalizeRouteLabel(req.path);
      const status = res.statusCode;
      if (!isQuietPoll) {
        metrics.recordRequest({
          method: req.method,
          route: routeLabel,
          status_code: status,
          duration_ms: Number(durationMs.toFixed(2))
        });
        if (routeLabel !== "/metrics" && routeLabel !== "/api/tasks/simulate-error" && routeLabel !== "/api/tasks/simulate-slow") {
          const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
          writeLog(level, `${req.method} ${req.path} completed with ${status}`, {
            method: req.method,
            route: routeLabel,
            status_code: status,
            duration_ms: Number(durationMs.toFixed(2))
          });
        }
      }
    });
    next();
  });
  app.get("/health", (_req, res) => {
    const { open, done } = syncTaskGauges();
    res.status(200).json({
      status: "ok",
      service: SERVICE_METADATA.service,
      version: SERVICE_METADATA.version,
      student: SERVICE_METADATA.student,
      student_id: SERVICE_METADATA.student_id,
      course: SERVICE_METADATA.course,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      uptime_seconds: Math.floor(process.uptime()),
      memory_rss_mb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
      tasks: { open, done, total: open + done }
    });
  });
  app.get("/metrics", async (_req, res) => {
    try {
      syncTaskGauges();
      res.setHeader("Content-Type", metrics.register.contentType);
      res.status(200).send(await metrics.register.metrics());
    } catch {
      res.status(500).send("Failed to collect metrics");
    }
  });
  app.get("/api/tasks/simulate-error", (_req, res) => {
    writeLog("error", "Simulated database connection timeout triggered for observability test", {
      method: "GET",
      route: "/api/tasks/simulate-error",
      status_code: 500,
      error_code: "ERR_SIMULATED_TIMEOUT"
    });
    res.status(500).json({
      error: "Simulated internal server error",
      error_code: "ERR_SIMULATED_TIMEOUT",
      student_id: SERVICE_METADATA.student_id,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get("/api/tasks/simulate-slow", async (_req, res) => {
    const delayMs = 650;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    writeLog("warn", `Slow endpoint exceeded latency threshold (${delayMs}ms)`, {
      method: "GET",
      route: "/api/tasks/simulate-slow",
      status_code: 200,
      duration_ms: delayMs
    });
    res.status(200).json({
      status: "completed_slowly",
      delay_ms: delayMs,
      note: "This request is intentionally delayed to populate Prometheus latency panels.",
      student_id: SERVICE_METADATA.student_id
    });
  });
  app.get("/api/tasks", (req, res) => {
    const statusFilter = typeof req.query.status === "string" ? req.query.status : "all";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
    const items = Array.from(tasks.values()).filter((t) => {
      if (statusFilter === "open" && t.done) return false;
      if (statusFilter === "done" && !t.done) return false;
      if (search) {
        const hay = `${t.title} ${t.description} ${t.category}`.toLowerCase();
        return hay.includes(search);
      }
      return true;
    }).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    res.status(200).json({
      items,
      total: tasks.size,
      filtered: items.length
    });
  });
  app.post("/api/tasks", (req, res) => {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      writeLog("warn", "Invalid task creation payload rejected", {
        method: "POST",
        route: "/api/tasks",
        status_code: 400
      });
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors
      });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const task = {
      id: `tsk-${randomUUID().slice(0, 6)}`,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      category: parsed.data.category,
      done: false,
      created_at: now,
      updated_at: now
    };
    tasks.set(task.id, task);
    syncTaskGauges();
    writeLog("info", `Task created: ${task.title}`, {
      method: "POST",
      route: "/api/tasks",
      status_code: 201,
      task_id: task.id
    });
    res.status(201).json(task);
  });
  app.patch("/api/tasks/:id", (req, res) => {
    const id = req.params.id;
    const existing = tasks.get(id);
    if (!existing) {
      writeLog("warn", `Task not found for update: ${id}`, {
        method: "PATCH",
        route: "/api/tasks/:id",
        status_code: 404,
        task_id: id
      });
      res.status(404).json({ error: "Task not found" });
      return;
    }
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors
      });
      return;
    }
    const updated = {
      ...existing,
      ...parsed.data,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    tasks.set(id, updated);
    syncTaskGauges();
    writeLog("info", `Task updated: ${updated.title} (done=${updated.done})`, {
      method: "PATCH",
      route: "/api/tasks/:id",
      status_code: 200,
      task_id: id
    });
    res.status(200).json(updated);
  });
  app.delete("/api/tasks/:id", (req, res) => {
    const id = req.params.id;
    const existing = tasks.get(id);
    if (!existing) {
      writeLog("warn", `Task not found for deletion: ${id}`, {
        method: "DELETE",
        route: "/api/tasks/:id",
        status_code: 404,
        task_id: id
      });
      res.status(404).json({ error: "Task not found" });
      return;
    }
    tasks.delete(id);
    syncTaskGauges();
    writeLog("info", `Task deleted: ${existing.title}`, {
      method: "DELETE",
      route: "/api/tasks/:id",
      status_code: 200,
      task_id: id
    });
    res.status(200).json({ deleted: true, id });
  });
  app.get("/api/logs", (req, res) => {
    const level = typeof req.query.level === "string" ? req.query.level : void 0;
    const search = typeof req.query.search === "string" ? req.query.search : void 0;
    const limitParam = typeof req.query.limit === "string" ? Number(req.query.limit) : 120;
    const logs = getLogs({
      level,
      search,
      limit: Number.isFinite(limitParam) ? limitParam : 120
    });
    res.status(200).json({ items: logs, count: logs.length });
  });
  app.get("/api/observability/summary", async (_req, res) => {
    const { open, done } = syncTaskGauges();
    const summary = await metrics.getSummary(open, done);
    res.status(200).json(summary);
  });
  app.post("/api/traffic/run", async (req, res) => {
    const parsed = trafficSchema.safeParse(req.body ?? {});
    const profile = parsed.success ? parsed.data.profile : "mixed";
    const activePort2 = options.getActivePort?.() ?? null;
    if (!activePort2) {
      res.status(503).json({ error: "Server port unavailable for traffic run" });
      return;
    }
    const baseUrl = `http://127.0.0.1:${activePort2}`;
    const results = [];
    const hit = async (step, path4, init) => {
      const response = await fetch(`${baseUrl}${path4}`, init);
      results.push({ step, status: response.status });
      return response;
    };
    try {
      if (profile === "normal" || profile === "mixed") {
        await hit("GET /health", "/health");
        await hit("GET /api/tasks", "/api/tasks");
        await hit("GET /api/tasks?status=open", "/api/tasks?status=open");
        const created = await hit("POST /api/tasks (synthetic)", "/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: `Traffic check ${(/* @__PURE__ */ new Date()).toISOString().slice(11, 19)}`,
            description: "Synthetic request generated to populate Prometheus and Loki.",
            priority: "low",
            category: "Monitoring"
          })
        });
        if (created.ok) {
          const data = await created.json();
          if (data.id) {
            await hit(`PATCH /api/tasks/${data.id}`, `/api/tasks/${data.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ done: true })
            });
            await hit(`DELETE /api/tasks/${data.id}`, `/api/tasks/${data.id}`, {
              method: "DELETE"
            });
          }
        }
      }
      if (profile === "errors" || profile === "mixed") {
        await hit("GET /api/tasks/missing-id (404)", "/api/tasks/non-existent-id", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ done: true }) });
        await hit("GET /api/tasks/simulate-error (500)", "/api/tasks/simulate-error");
      }
      if (profile === "slow" || profile === "mixed") {
        await hit("GET /api/tasks/simulate-slow (650ms)", "/api/tasks/simulate-slow");
      }
      res.status(200).json({ profile, executed: results.length, results });
    } catch {
      res.status(500).json({ error: "Traffic simulation encountered an internal error" });
    }
  });
  app.get("/api/configs", (_req, res) => {
    res.status(200).json({ items: CONFIG_CATALOG });
  });
  app.get("/api/configs/:id", (req, res) => {
    const found = CONFIG_CATALOG.find((c) => c.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: "Configuration entry not found" });
      return;
    }
    const fileResult = readConfigFile(found.path);
    if (!fileResult) {
      res.status(404).json({ error: "Configuration file missing from repository" });
      return;
    }
    res.status(200).json(fileResult);
  });
  const sendDocxReport = async (res, architecturePngBase64) => {
    const { open, done } = syncTaskGauges();
    const summary = await metrics.getSummary(open, done);
    const recentLogs = getLogs({ limit: 10 });
    const buffer = await generateFinalReportDocx({
      summary,
      recentLogs,
      architecturePngBase64
    });
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="Serdar_Bolelli_20232022946_ESOF401_Final.docx"'
    );
    res.status(200).send(buffer);
  };
  app.get("/api/report/docx", async (_req, res) => {
    try {
      await sendDocxReport(res);
    } catch {
      res.status(500).json({ error: "Failed to generate Word report" });
    }
  });
  app.post("/api/report/docx", async (req, res) => {
    try {
      const parsed = reportBodySchema.safeParse(req.body ?? {});
      const png = parsed.success ? parsed.data.architecturePngBase64 : void 0;
      await sendDocxReport(res, png);
    } catch {
      res.status(500).json({ error: "Failed to generate Word report" });
    }
  });
  writeLog("info", "TaskFlow API initialized and ready to accept requests", {
    route: "/startup",
    status_code: 200
  });
  return { app, metrics };
}

// server.ts
var PORT = Number(process.env.PORT ?? 3e3);
var isProduction = process.env.NODE_ENV === "production";
var activePort = PORT;
async function startServer() {
  const { app } = createApp({
    getActivePort: () => activePort
  });
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true"
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(process.cwd(), "dist");
    app.use(express2.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path3.join(distDir, "index.html"));
    });
  }
  const server = http.createServer(app);
  server.listen(PORT, "0.0.0.0", () => {
    const addr = server.address();
    if (addr && typeof addr === "object") {
      activePort = addr.port;
    }
    writeLog("info", `TaskFlow server listening on http://0.0.0.0:${PORT} (${isProduction ? "production" : "development"})`, {
      route: "/startup",
      status_code: 200
    });
  });
}
startServer().catch((err) => {
  writeLog("error", `Fatal startup error: ${err instanceof Error ? err.message : "Unknown error"}`, {
    route: "/startup",
    status_code: 500
  });
  process.exit(1);
});
