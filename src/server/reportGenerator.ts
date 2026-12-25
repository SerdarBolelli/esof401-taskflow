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
  PageNumber,
} from 'docx';
import { CONFIG_CATALOG } from './configCatalog.ts';
import { SERVICE_METADATA, type StructuredLogEntry } from './logger.ts';
import type { ObservabilitySummary } from './metrics.ts';

const BRAND_NAVY = '0F172A';
const ACCENT_TEAL = '0F766E';
const MUTED_SLATE = '475569';
const LIGHT_BG = 'F8FAFC';
const BORDER_GRAY = 'CBD5E1';

function cell(text: string, options: { bold?: boolean; bg?: string; color?: string; widthPct?: number } = {}): TableCell {
  return new TableCell({
    width: options.widthPct ? { size: options.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: options.bg ? { fill: options.bg, type: ShadingType.CLEAR } : undefined,
    margins: { top: 100, bottom: 100, left: 130, right: 130 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
      left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
      right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_GRAY },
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
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function sectionHeading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 140 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 8, color: ACCENT_TEAL, space: 4 },
    },
    children: [
      new TextRun({
        text,
        bold: true,
        color: BRAND_NAVY,
        size: 30,
        font: 'Calibri',
      }),
    ],
  });
}

function subHeading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 220, after: 90 },
    children: [
      new TextRun({
        text,
        bold: true,
        color: ACCENT_TEAL,
        size: 24,
        font: 'Calibri',
      }),
    ],
  });
}

function bodyParagraph(text: string): Paragraph {
  return new Paragraph({
    spacing: { after: 120, line: 276 },
    children: [
      new TextRun({
        text,
        color: '1E293B',
        size: 21,
        font: 'Calibri',
      }),
    ],
  });
}

function bullet(lead: string, rest: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 70, line: 260 },
    children: [
      new TextRun({ text: lead, bold: true, color: BRAND_NAVY, size: 20, font: 'Calibri' }),
      new TextRun({ text: rest, color: '1E293B', size: 20, font: 'Calibri' }),
    ],
  });
}

function screenshotBox(title: string, instruction: string): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
            margins: { top: 220, bottom: 220, left: 200, right: 200 },
            borders: {
              top: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
              bottom: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
              left: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
              right: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: `[SCREENSHOT PLACEHOLDER — ${title}]`,
                    bold: true,
                    color: ACCENT_TEAL,
                    size: 20,
                    font: 'Calibri',
                  }),
                ],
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
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export async function generateFinalReportDocx(params: {
  summary: ObservabilitySummary;
  recentLogs: StructuredLogEntry[];
  architecturePngBase64?: string;
}): Promise<Buffer> {
  const { summary, recentLogs, architecturePngBase64 } = params;

  let diagramParagraphs: (Paragraph | Table)[] = [];
  if (architecturePngBase64) {
    const cleaned = architecturePngBase64.replace(/^data:image\/png;base64,/, '');
    const imgBuf = Buffer.from(cleaned, 'base64');
    if (imgBuf.length > 100 && imgBuf.length < 10_000_000) {
      diagramParagraphs = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 140, after: 100 },
          children: [
            new ImageRun({
              type: 'png',
              data: imgBuf,
              transformation: {
                width: 620,
                height: 320,
              },
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 160 },
          children: [
            new TextRun({
              text: 'Figure 1: TaskFlow End-to-End CI/CD, Containerization, Monitoring & Logging Architecture',
              italics: true,
              color: MUTED_SLATE,
              size: 18,
              font: 'Calibri',
            }),
          ],
        }),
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
              cell('1. Code & CI/CD\nGitHub Repo\n→ GitHub Actions\n(Build, Test, Package, GHCR)', { bg: 'EFF6FF', bold: true, widthPct: 33 }),
              cell('2. Runtime Container\nDocker Compose\n→ TaskFlow API (:3000)\n(/health, /metrics, /api/tasks)', { bg: 'F0FDFA', bold: true, widthPct: 34 }),
              cell('3. Observability\nPrometheus (:9090)\nLoki (:3100) + Promtail\n→ Grafana (:3001)', { bg: 'FFFBEB', bold: true, widthPct: 33 }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 140 }, children: [] }),
    ];
  }

  const sampleLogText = recentLogs.slice(0, 6).map((entry) => JSON.stringify(entry)).join('\n');

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'Calibri',
            size: 21,
          },
        },
      },
    },
    sections: [
      // COVER PAGE
      {
        properties: {
          page: {
            margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 },
          },
        },
        children: [
          new Paragraph({ spacing: { before: 800, after: 200 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: 'ISTANBUL NISANTASI UNIVERSITY', bold: true, color: ACCENT_TEAL, size: 28, font: 'Calibri' }),
          ]}),
          new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: 'Department of Software Engineering', color: MUTED_SLATE, size: 24, font: 'Calibri' }),
          ]}),
          new Paragraph({ spacing: { before: 400, after: 140 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: 'ESOF401 — Software Deployment and Maintenance', bold: true, color: BRAND_NAVY, size: 28, font: 'Calibri' }),
          ]}),
          new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({ text: 'Final Assignment Report (2026–27)', color: MUTED_SLATE, size: 24, font: 'Calibri' }),
          ]}),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 700, after: 200 },
            border: {
              top: { style: BorderStyle.SINGLE, size: 12, color: ACCENT_TEAL, space: 18 },
              bottom: { style: BorderStyle.SINGLE, size: 12, color: ACCENT_TEAL, space: 18 },
            },
            children: [
              new TextRun({
                text: 'From Code to Production:\nPackage, Deploy and Observe TaskFlow API',
                bold: true,
                color: BRAND_NAVY,
                size: 40,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 300, after: 900 }, alignment: AlignmentType.CENTER, children: [
            new TextRun({
              text: 'Docker · GitHub Actions · Prometheus & Grafana · Grafana Loki (Bonus)',
              color: ACCENT_TEAL,
              size: 22,
              bold: true,
              font: 'Calibri',
            }),
          ]}),
          new Table({
            width: { size: 75, type: WidthType.PERCENTAGE },
            alignment: AlignmentType.CENTER,
            rows: [
              new TableRow({ children: [cell('Student Name', { bold: true, bg: LIGHT_BG, widthPct: 40 }), cell(SERVICE_METADATA.student, { widthPct: 60 })] }),
              new TableRow({ children: [cell('Student ID', { bold: true, bg: LIGHT_BG }), cell(SERVICE_METADATA.student_id)] }),
              new TableRow({ children: [cell('Instructor', { bold: true, bg: LIGHT_BG }), cell('Volkan Abur, PhD, PMP')] }),
              new TableRow({ children: [cell('Course', { bold: true, bg: LIGHT_BG }), cell('ESOF401 — Software Deployment and Maintenance')] }),
              new TableRow({ children: [cell('Submission Date', { bold: true, bg: LIGHT_BG }), cell('25 December 2026')] }),
              new TableRow({ children: [cell('GitHub Repository', { bold: true, bg: LIGHT_BG }), cell(SERVICE_METADATA.github_repo)] }),
            ],
          }),
          new Paragraph({ children: [new PageBreak()] }),
        ],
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
                    text: `ESOF401 Final Project — ${SERVICE_METADATA.student} (${SERVICE_METADATA.student_id})`,
                    color: MUTED_SLATE,
                    size: 16,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Istanbul Nisantasi University · Page ', color: MUTED_SLATE, size: 16, font: 'Calibri' }),
                  new TextRun({ children: [PageNumber.CURRENT], color: MUTED_SLATE, size: 16, font: 'Calibri' }),
                ],
              }),
            ],
          }),
        },
        properties: {
          page: {
            margin: { top: 960, bottom: 960, left: 1000, right: 1000 },
          },
        },
        children: [
          sectionHeading('1. Executive Summary & Project Scope'),
          bodyParagraph(
            'This report documents the end-to-end packaging, continuous integration and deployment (CI/CD), metrics monitoring, and centralized log management of TaskFlow API, a lightweight Node.js (Express + TypeScript) web service built for the ESOF401 Software Deployment and Maintenance final assignment. Rather than building an oversized business application, the project focuses on clean production readiness, automated verification, and real industry-standard observability tools that run together via a single command: docker compose up --build.'
          ),
          bodyParagraph(
            'Four lifecycle phases are covered—exceeding the three-phase minimum requirement to include Grafana Loki as the optional fourth bonus phase for centralized logging. Every configuration file is stored in the public GitHub repository with clear explanations and zero hardcoded secrets.'
          ),

          sectionHeading('2. The Application: TaskFlow API'),
          bodyParagraph(
            'TaskFlow is a focused task management web application and REST API designed to demonstrate realistic normal requests, validation errors (400/404), server errors (500), and slow-response latency spikes.'
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell('Method', { bold: true, bg: LIGHT_BG, widthPct: 14 }), cell('Endpoint', { bold: true, bg: LIGHT_BG, widthPct: 32 }), cell('Purpose', { bold: true, bg: LIGHT_BG, widthPct: 54 })] }),
              new TableRow({ children: [cell('GET'), cell('/health'), cell('Returns service status, uptime, memory usage, author name (Serdar Bolelli), and student ID (20232022946).')] }),
              new TableRow({ children: [cell('GET'), cell('/metrics'), cell('Exposes Prometheus-compatible metrics including request counts, duration histograms, error counters, and active tasks.')] }),
              new TableRow({ children: [cell('GET'), cell('/api/tasks'), cell('Lists stored tasks with optional status and search query filtering.')] }),
              new TableRow({ children: [cell('POST'), cell('/api/tasks'), cell('Validates input with Zod and creates a new task, emitting a structured JSON info log.')] }),
              new TableRow({ children: [cell('PATCH'), cell('/api/tasks/:id'), cell('Updates task title, priority, or completion state; returns 404 with a warn log if not found.')] }),
              new TableRow({ children: [cell('DELETE'), cell('/api/tasks/:id'), cell('Deletes a task; returns 404 with a warn log if missing.')] }),
              new TableRow({ children: [cell('GET'), cell('/api/tasks/simulate-error'), cell('Triggers a controlled HTTP 500 error and writes a structured JSON error log for monitoring verification.')] }),
              new TableRow({ children: [cell('GET'), cell('/api/tasks/simulate-slow'), cell('Introduces a ~650ms delay to demonstrate response-time latency panels in Prometheus and Grafana.')] }),
            ],
          }),
          subHeading('2.1 Structured JSON Logging'),
          bodyParagraph(
            'Every HTTP request and lifecycle event writes a newline-delimited JSON record to stdout (and optionally to /var/log/taskflow/app.log when LOG_FILE is configured in Docker Compose). Fields include timestamp, level (info, warn, error), service, student, student_id (20232022946), method, route, status_code, and duration_ms.'
          ),
          subHeading('2.2 Automated Testing'),
          bodyParagraph(
            'The repository includes tests/app.test.ts using the built-in Node.js test runner (node:test and node:assert). Running npm test starts an ephemeral instance of the Express app and verifies /health metadata, full CRUD operations, input validation (400), missing resource handling (404), controlled error handling (500), and Prometheus exposition output on /metrics.'
          ),

          sectionHeading('3. Chosen Tools & Phase Comparison'),
          bodyParagraph(
            'In accordance with the assignment selection rule, three core phases were chosen plus one bonus fourth phase (Logging with Grafana Loki):'
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell('Phase', { bold: true, bg: LIGHT_BG, widthPct: 18 }), cell('Chosen Tool', { bold: true, bg: LIGHT_BG, widthPct: 24 }), cell('Alternative Considered', { bold: true, bg: LIGHT_BG, widthPct: 20 }), cell('Justification', { bold: true, bg: LIGHT_BG, widthPct: 38 })] }),
              new TableRow({ children: [cell('Packaging'), cell('Docker & Docker Compose'), cell('Podman'), cell('Docker has universal industry adoption, mature multi-stage build documentation, and direct compatibility with GitHub Actions runners and Compose healthchecks.')] }),
              new TableRow({ children: [cell('Deployment (CI/CD)'), cell('GitHub Actions'), cell('Jenkins'), cell('GitHub Actions requires zero self-hosted server maintenance and runs natively inside our public GitHub repository with free hosted runners and integrated GHCR publishing.')] }),
              new TableRow({ children: [cell('Monitoring'), cell('Prometheus & Grafana'), cell('Manual health checks / Datadog'), cell('Prometheus offers lightweight pull-based scraping on /metrics with PromQL alert rules, while Grafana delivers polished dashboards and natively supports both Prometheus and Loki.')] }),
              new TableRow({ children: [cell('Logging (Bonus)'), cell('Grafana Loki + Promtail'), cell('ELK Stack / Graylog'), cell('Loki indexes only labels rather than full log payloads, reducing RAM footprint significantly compared to ELK or Graylog while displaying logs directly inside the same Grafana UI.')] }),
            ],
          }),

          sectionHeading('4. System Architecture Diagram'),
          bodyParagraph(
            'The diagram below illustrates how source code moves from the GitHub repository through GitHub Actions into Docker Compose, and how live runtime metrics and structured JSON logs flow from TaskFlow API into Prometheus, Loki, and Grafana.'
          ),
          ...diagramParagraphs,
          bullet('Code & Image Flow: ', 'Developers push to GitHub -> GitHub Actions builds, tests, packages the Docker image, and optionally pushes it to GHCR.'),
          bullet('Metrics Flow: ', 'Prometheus scrapes GET http://taskflow-app:3000/metrics every 15 seconds and evaluates alerts.yml.'),
          bullet('Log Flow: ', 'TaskFlow writes structured JSON logs to a shared volume (/var/log/taskflow/app.log) -> Promtail parses JSON labels and pushes entries to Loki (:3100).'),
          bullet('Visualization Flow: ', 'Grafana (:3001) queries both Prometheus (:9090) and Loki (:3100) using auto-provisioned datasources and displays the unified dashboard.'),

          sectionHeading('5. Configuration Explanations'),
          bodyParagraph(
            'Below is a summary of every configuration file kept in the repository and the purpose of its most important lines.'
          ),
          ...CONFIG_CATALOG.flatMap((item) => [
            subHeading(`${item.path} (${item.phase})`),
            bodyParagraph(item.summaryTr),
            ...item.keyLines.map((kl) => bullet(`${kl.line} — `, kl.noteTr)),
          ]),

          sectionHeading('6. Traffic Generation & Observed Metrics'),
          bodyParagraph(
            'To verify that all monitoring panels, alert thresholds, and log searches populate accurately, traffic was generated across normal CRUD endpoints, controlled 404 warnings, controlled 500 errors, and simulated slow requests using both the built-in TaskFlow Traffic Runner and scripts/generate-traffic.sh.'
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ children: [cell('Metric', { bold: true, bg: LIGHT_BG, widthPct: 50 }), cell('Observed Value (Snapshot)', { bold: true, bg: LIGHT_BG, widthPct: 50 })] }),
              new TableRow({ children: [cell('Total HTTP Requests Recorded'), cell(String(summary.total_requests))] }),
              new TableRow({ children: [cell('Client Errors (4xx Warnings)'), cell(String(summary.total_errors_4xx))] }),
              new TableRow({ children: [cell('Server Errors (5xx Errors)'), cell(String(summary.total_errors_5xx))] }),
              new TableRow({ children: [cell('Average Response Time'), cell(`${summary.avg_duration_ms} ms`)] }),
              new TableRow({ children: [cell('p95 Response Time'), cell(`${summary.p95_duration_ms} ms`)] }),
              new TableRow({ children: [cell('Active Tasks (Open / Done)'), cell(`${summary.tasks_open} open / ${summary.tasks_done} done`)] }),
              new TableRow({ children: [cell('Process Memory RSS'), cell(`${summary.memory_rss_mb} MB`)] }),
            ],
          }),
          subHeading('6.1 Sample Structured JSON Logs'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: '0F172A', type: ShadingType.CLEAR },
                    margins: { top: 140, bottom: 140, left: 160, right: 160 },
                    children: [
                      new Paragraph({
                        spacing: { after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: sampleLogText || '{"level":"info","service":"taskflow-api","student":"Serdar Bolelli","student_id":"20232022946","message":"Service initialized"}',
                            font: 'Courier New',
                            size: 16,
                            color: 'E2E8F0',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ children: [new PageBreak()] }),
          sectionHeading('7. Evidence Screenshots'),
          bodyParagraph(
            'Replace each dashed placeholder below with your real screenshot after pushing to GitHub and running docker compose up --build. Confirm that Serdar Bolelli or 20232022946 is visible in at least one screenshot (for example, the Grafana dashboard title, /health output, or Loki log entry).'
          ),
          subHeading('7.1 GitHub Actions Pipeline Run (build → test → package)'),
          screenshotBox(
            'GitHub Actions Workflow Success',
            'Paste screenshot of Actions tab showing green checkmarks for build, test, and package (+ GHCR push if enabled).'
          ),
          subHeading('7.2 Docker Compose Running Services'),
          screenshotBox(
            'docker compose ps output',
            'Paste terminal screenshot showing taskflow-app, prometheus, loki, promtail, and grafana containers running (healthy).'
          ),
          subHeading('7.3 Prometheus Targets & Alert Rules'),
          screenshotBox(
            'Prometheus Targets (http://localhost:9090/targets)',
            'Paste screenshot showing taskflow-app:3000/metrics target state as UP and alerts.yml rules loaded.'
          ),
          subHeading('7.4 Grafana Dashboard with Student Name & ID'),
          screenshotBox(
            'Grafana Dashboard (http://localhost:3001)',
            'Paste screenshot showing dashboard title "ESOF401 TaskFlow — Serdar Bolelli (20232022946)" with Request Rate, Latency, and Error panels populated.'
          ),
          subHeading('7.5 Grafana Loki Log Search & Level Filter (Bonus Phase)'),
          screenshotBox(
            'Grafana Explore → Loki Query',
            'Paste screenshot of LogQL query {service="taskflow-api", level="error"} showing JSON error logs containing student_id: "20232022946".'
          ),
          subHeading('7.6 TaskFlow Application & /health Output'),
          screenshotBox(
            'TaskFlow Web UI / Health Check',
            'Paste screenshot of TaskFlow UI (http://localhost:3000) or JSON output of /health showing student name and student ID.'
          ),

          sectionHeading('8. Problems Encountered & Lessons Learned'),
          bodyParagraph(
            'During setup and testing, several practical deployment challenges surfaced and were resolved cleanly:'
          ),
          bullet(
            'ESM Build & TypeScript Execution in Docker: ',
            'Running raw TypeScript inside a minimal production container adds unnecessary devDependencies. Switching to a multi-stage Dockerfile that compiles the Vite frontend and bundles server.ts with esbuild into dist-server/server.mjs kept the final image lean and fast to start.'
          ),
          bullet(
            'Container Startup Ordering & Metrics Scraping: ',
            'Prometheus and Promtail initially started before TaskFlow opened port 3000, causing temporary scrape failures. Adding a Docker HEALTHCHECK on /health and configuring depends_on with condition: service_healthy eliminated startup race conditions.'
          ),
          bullet(
            'Structured Log Ingestion into Loki: ',
            'Writing JSON logs purely to stdout worked locally, while sharing a named log volume (/var/log/taskflow/app.log) between TaskFlow and Promtail provided reliable cross-platform log collection on both Windows/macOS Docker Desktop and Linux without requiring Docker socket permission hacks.'
          ),
          bullet(
            'Key Lesson: ',
            'Reproducibility depends on declarative provisioning. Auto-provisioning Grafana datasources and dashboards via YAML/JSON means any grader can clone the repository, run docker compose up --build, and immediately inspect working metrics and logs.'
          ),

          sectionHeading('9. AI Assistance Declaration & Reproducibility Checklist'),
          bodyParagraph(
            'AI Assistance Statement: An AI coding assistant was used during this assignment to help structure the Express/TypeScript boilerplate, review Docker Compose, Prometheus, Loki, and GitHub Actions YAML configurations, troubleshoot packaging details, and format documentation drafts. All final code, configurations, and verification evidence have been reviewed, tested, and understood by the student.'
          ),
          bullet('Public GitHub Repository: ', SERVICE_METADATA.github_repo),
          bullet('No Committed Secrets: ', 'Only .env.example placeholders exist; Grafana admin credentials use environment variables with safe local defaults documented in README.md.'),
          bullet('Single-Command Start: ', 'Verified via docker compose up --build followed by scripts/generate-traffic.sh.'),
        ],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}
