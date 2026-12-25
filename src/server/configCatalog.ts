import fs from 'node:fs';
import path from 'node:path';

export interface ConfigCatalogItem {
  id: string;
  label: string;
  path: string;
  phase: 'Packaging' | 'CI/CD' | 'Monitoring' | 'Logging' | 'Testing' | 'Documentation';
  summaryTr: string;
  keyLines: { line: string; noteTr: string }[];
}

export const CONFIG_CATALOG: ConfigCatalogItem[] = [
  {
    id: 'dockerfile',
    label: 'Dockerfile',
    path: 'Dockerfile',
    phase: 'Packaging',
    summaryTr: 'Uygulamayı iki aşamalı (multi-stage) olarak küçük ve güvenli bir Alpine Linux imajına paketler.',
    keyLines: [
      { line: 'FROM node:22-alpine AS builder', noteTr: 'Derleme için hafif Node 22 Alpine taban imajını kullanır.' },
      { line: 'USER node', noteTr: 'Güvenlik için konteyneri root yerine yetkisiz kullanıcıyla çalıştırır.' },
      { line: 'HEALTHCHECK --interval=30s ...', noteTr: '/health endpoint\'ine düzenli istek atarak konteyner sağlığını doğrular.' },
    ],
  },
  {
    id: 'docker-compose',
    label: 'docker-compose.yml',
    path: 'docker-compose.yml',
    phase: 'Packaging',
    summaryTr: 'TaskFlow API, Prometheus, Loki, Promtail ve Grafana olmak üzere 5 servisi tek komutla ayağa kaldırır.',
    keyLines: [
      { line: 'depends_on: taskflow-app (service_healthy)', noteTr: 'Diğer servislerin uygulama hazır olana kadar beklemesini sağlar.' },
      { line: 'networks: [observability]', noteTr: 'Konteynerlerin servis adlarıyla (örn. taskflow-app:3000) konuşmasını sağlar.' },
      { line: 'volumes: prometheus-data, loki-data, grafana-data', noteTr: 'Metrik, log ve dashboard verilerini kalıcı olarak saklar.' },
    ],
  },
  {
    id: 'github-actions',
    label: 'ci-cd.yml',
    path: '.github/workflows/ci-cd.yml',
    phase: 'CI/CD',
    summaryTr: 'Her push ve pull request sonrası build → test → package adımlarını ve GHCR imaj push işlemini çalıştırır.',
    keyLines: [
      { line: 'npm ci && npm run build', noteTr: 'Temiz bağımlılık kurulumu yapıp frontend ve backend paketlerini derler.' },
      { line: 'npm test', noteTr: 'Otomatik Node test paketini (health, CRUD, hata, metrics) çalıştırır.' },
      { line: 'docker/build-push-action@v6', noteTr: 'Docker imajını paketler ve main dalında GHCR\'a yükler.' },
    ],
  },
  {
    id: 'prometheus',
    label: 'prometheus.yml',
    path: 'monitoring/prometheus/prometheus.yml',
    phase: 'Monitoring',
    summaryTr: 'TaskFlow API\'nin /metrics endpoint\'ini her 15 saniyede bir kazıyarak (scrape) zaman serisi verisi toplar.',
    keyLines: [
      { line: 'scrape_interval: 15s', noteTr: 'Metriklerin her 15 saniyede bir çekilme sıklığını belirler.' },
      { line: "targets: ['taskflow-app:3000']", noteTr: 'Docker ağı içindeki TaskFlow servisini hedef olarak tanımlar.' },
      { line: 'rule_files: ["alerts.yml"]', noteTr: 'Yüksek hata oranı ve yavaş yanıt uyarı kurallarını yükler.' },
    ],
  },
  {
    id: 'alerts',
    label: 'alerts.yml',
    path: 'monitoring/prometheus/alerts.yml',
    phase: 'Monitoring',
    summaryTr: '5xx hata oranı, yavaş yanıt süresi ve servis kesintisi için örnek Prometheus uyarı kuralları içerir.',
    keyLines: [
      { line: 'alert: HighErrorRate', noteTr: '5xx hata oranı 2 dakika boyunca %5\'i aşarsa uyarı üretir.' },
      { line: 'alert: SlowResponseTime', noteTr: 'p95 yanıt süresi 0.5 saniyenin üzerine çıktığında tetiklenir.' },
      { line: 'alert: TaskFlowServiceDown', noteTr: 'up == 0 olduğunda servisin ulaşılamaz olduğunu bildirir.' },
    ],
  },
  {
    id: 'loki',
    label: 'loki-config.yml',
    path: 'monitoring/loki/loki-config.yml',
    phase: 'Logging',
    summaryTr: 'Hafif log toplama ve sorgulama sunucusu olarak yapılandırılmış Loki konfigürasyonudur.',
    keyLines: [
      { line: 'http_listen_port: 3100', noteTr: 'Loki HTTP API ve Grafana sorgu portunu belirler.' },
      { line: 'schema: v13 / store: tsdb', noteTr: 'Modern ve verimli Loki zaman serisi log indeksleme formatıdır.' },
      { line: 'retention_period: 168h', noteTr: 'Logları 7 gün boyunca saklayıp eski kayıtları otomatik temizler.' },
    ],
  },
  {
    id: 'promtail',
    label: 'promtail-config.yml',
    path: 'monitoring/promtail/promtail-config.yml',
    phase: 'Logging',
    summaryTr: 'Uygulamanın ürettiği JSON loglarını okuyup seviye (level) ve öğrenci numarası etiketleriyle Loki\'ye gönderir.',
    keyLines: [
      { line: '__path__: /var/log/taskflow/*.log', noteTr: 'Ortak Docker volume üzerindeki uygulama log dosyasını izler.' },
      { line: 'json: expressions { level, student_id, route }', noteTr: 'JSON alanlarını otomatik ayrıştırır.' },
      { line: 'labels: { level, student_id }', noteTr: 'Grafana\'da LogQL ile hızlı seviye filtrelemesini sağlar.' },
    ],
  },
  {
    id: 'grafana-ds',
    label: 'datasources.yml',
    path: 'monitoring/grafana/provisioning/datasources/datasources.yml',
    phase: 'Monitoring',
    summaryTr: 'Grafana açıldığında Prometheus ve Loki veri kaynaklarını elle ayar gerektirmeden otomatik bağlar.',
    keyLines: [
      { line: 'url: http://prometheus:9090', noteTr: 'Metrik kaynağı olarak Prometheus servisini varsayılan yapar.' },
      { line: 'url: http://loki:3100', noteTr: 'Log kaynağı olarak Loki servisini otomatik ekler.' },
    ],
  },
  {
    id: 'grafana-dash',
    label: 'taskflow-dashboard.json',
    path: 'monitoring/grafana/dashboards/taskflow-dashboard.json',
    phase: 'Monitoring',
    summaryTr: 'Başlığında Serdar Bolelli (20232022946) bulunan 6 panelli hazır Grafana gözlemlenebilirlik panosudur.',
    keyLines: [
      { line: '"title": "ESOF401 TaskFlow — Serdar Bolelli (20232022946)"', noteTr: 'Ödev kanıtı için ad ve öğrenci numarasını pano başlığında gösterir.' },
      { line: 'Request Rate / Latency / Errors / Loki Logs', noteTr: 'Metrik ve log panellerini tek ekranda birleştirir.' },
    ],
  },
  {
    id: 'traffic-sh',
    label: 'generate-traffic.sh',
    path: 'scripts/generate-traffic.sh',
    phase: 'Testing',
    summaryTr: 'Normal CRUD istekleri, 404 uyarısı, 500 hatası ve yavaş istek üreterek panoları doldurur.',
    keyLines: [
      { line: 'POST /api/tasks & GET /api/tasks', noteTr: 'Normal 200/201 trafiği ve info logları üretir.' },
      { line: 'GET /api/tasks/simulate-error', noteTr: 'Grafana hata grafiği ve Loki error logu için 500 hatası üretir.' },
      { line: 'GET /api/tasks/simulate-slow', noteTr: 'Yanıt süresi grafiğinde belirgin gecikme artışı oluşturur.' },
    ],
  },
  {
    id: 'tests',
    label: 'app.test.ts',
    path: 'tests/app.test.ts',
    phase: 'Testing',
    summaryTr: 'Node\'un dahili test çalıştırıcısı ile health, CRUD, validasyon, 500 hata ve Prometheus metriklerini test eder.',
    keyLines: [
      { line: 'test("GET /health returns ok")', noteTr: 'Servis sağlığını ve öğrenci metadata alanlarını doğrular.' },
      { line: 'test("GET /metrics exposes Prometheus format")', noteTr: 'Prometheus metrik adlarının gerçekten üretildiğini kontrol eder.' },
    ],
  },
  {
    id: 'readme',
    label: 'README.md',
    path: 'README.md',
    phase: 'Documentation',
    summaryTr: 'Adım adım kurulum, Docker Compose, GitHub Actions, LogQL sorguları ve rapor teslim kılavuzunu içerir.',
    keyLines: [
      { line: 'docker compose up --build', noteTr: 'Tüm gözlemlenebilirlik yığınını tek komutla başlatır.' },
    ],
  },
];

const ALLOWLIST_PATHS = new Set(CONFIG_CATALOG.map((item) => item.path));

export function readConfigFile(relativePath: string): { item: ConfigCatalogItem; content: string } | null {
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
    content: fs.readFileSync(resolved, 'utf-8'),
  };
}
