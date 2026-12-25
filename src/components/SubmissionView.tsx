import { useState } from 'react';
import { Download, Copy, Check, ExternalLink } from 'lucide-react';
import { renderArchitecturePngBase64 } from './ArchitectureDiagram.tsx';

interface SubmissionViewProps {
  onNotify: (msg: string) => void;
}

const RUBRIC_ROWS = [
  { criterion: 'Application & Public Repository', max: 10, detail: 'TaskFlow API, /health, structured JSON logs, automated node:test suite, README.md' },
  { criterion: 'Docker & Docker Compose (Packaging)', max: 15, detail: 'Multi-stage Dockerfile + 5-service docker-compose.yml with healthchecks' },
  { criterion: 'GitHub Actions (CI/CD)', max: 15, detail: 'build → test → package pipeline + optional GHCR container publish' },
  { criterion: 'Prometheus & Grafana (Monitoring)', max: 15, detail: '/metrics, prometheus.yml, alerts.yml, 7-panel auto-provisioned dashboard' },
  { criterion: 'End-to-End Demo & Traffic', max: 15, detail: 'Run generate-traffic script and capture populated dashboards & error logs' },
  { criterion: 'Architecture & Config Explanations', max: 15, detail: 'Embedded vector-sharp architecture diagram + line-by-line explanations' },
  { criterion: 'Tool Choice Justifications', max: 5, detail: '2–3 sentence comparison per phase (Docker vs Podman, Actions vs Jenkins, etc.)' },
  { criterion: 'Reproducibility & Report Quality', max: 10, detail: 'Single-command docker compose up + formatted Word report (.docx)' },
  { criterion: 'Bonus: Grafana Loki + Promtail (Logging)', max: 5, detail: '4th phase centralized JSON logging inside Grafana (total capped at 100)' },
];

const GITHUB_COMMANDS = `git init
git add .
git commit -m "ESOF401 final project: TaskFlow API, Docker, CI/CD, Prometheus, Grafana & Loki"
git branch -M main
git remote add origin https://github.com/SerdarBolelli/esof401-taskflow.git
git push -u origin main`;

const SCREENSHOT_STEPS = [
  'GitHub → Actions sekmesinde build, test ve package adımlarının yeşil onay ekranı',
  'Terminalde docker compose ps çıktısı (5 konteyner: healthy / Up)',
  'Prometheus http://localhost:9090/targets sayfasında taskflow-api → UP',
  'Grafana http://localhost:3001 panosu: başlıkta "Serdar Bolelli (20232022946)" görünür olmalı',
  'Grafana → Explore → Loki: {service="taskflow-api", level="error"} sorgu sonucu',
  'http://localhost:3000/health veya TaskFlow arayüzü çıktısı',
];

export function SubmissionView({ onNotify }: SubmissionViewProps) {
  const [downloading, setDownloading] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleDownloadReport = async () => {
    setDownloading(true);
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
      if (!res.ok) throw new Error('Report download failed');

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Serdar_Bolelli_20232022946_ESOF401_Final.docx';
      link.click();
      URL.revokeObjectURL(url);
      onNotify('Word raporu indirildi: Serdar_Bolelli_20232022946_ESOF401_Final.docx');
    } catch {
      onNotify('Word raporu oluşturulurken bir hata oluştu.');
    } finally {
      setDownloading(false);
    }
  };

  const copyCommands = async () => {
    await navigator.clipboard.writeText(GITHUB_COMMANDS);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Primary Download Banner */}
      <section className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Serdar_Bolelli_20232022946_ESOF401_Final.docx
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Kapak sayfası, araç karşılaştırmaları, yüksek çözünürlüklü mimari diyagram, konfigürasyon açıklamaları, canlı trafik özeti, ekran görüntüsü kutuları ve yapay zeka kullanım beyanı hazır Word belgesi olarak üretilir.
          </p>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadReport}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          {downloading ? 'Preparing .docx...' : 'Download Word Report'}
        </button>
      </section>

      {/* Step-by-Step GitHub & Docker Guide */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white p-6 lg:col-span-7 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Adım Adım GitHub & Teslim Rehberi</h3>
            <p className="mt-1 text-xs text-slate-500">
              Hesap: https://github.com/SerdarBolelli · Teslim: 25 Aralık, 23:59 (Sanal Kampüs)
            </p>
          </div>

          <ol className="space-y-4 text-sm text-slate-700">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-700 pt-0.5">01</span>
              <div>
                <div className="font-medium text-slate-900">GitHub&apos;da Public Repo Oluştur</div>
                <p className="mt-0.5 text-xs text-slate-600">
                  GitHub hesabında <code className="font-mono">esof401-taskflow</code> adında <strong>Public</strong> bir depo aç (README ekleme seçeneğini işaretleme, çünkü bizim hazır <code className="font-mono">README.md</code> dosyamız var).
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-700 pt-0.5">02</span>
              <div>
                <div className="font-medium text-slate-900">AI Studio GitHub Senkronizasyonu veya Git Push</div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Doğrudan AI Studio&apos;nun GitHub düğmesiyle depoya aktarabilir ya da projeyi indirip aşağıdaki komutlarla gönderebilirsin.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-700 pt-0.5">03</span>
              <div>
                <div className="font-medium text-slate-900">GitHub Actions Pipeline&apos;ını Kontrol Et</div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Push sonrası <strong>Actions</strong> sekmesinde <em>build → test → package</em> adımlarının yeşil geçmesini bekle. (Gerekirse Settings → Actions → General altında Read and write permissions aç.)
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-700 pt-0.5">04</span>
              <div>
                <div className="font-medium text-slate-900">Docker Compose Çalıştır ve Trafik Üret</div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Bilgisayarında veya GitHub Codespaces&apos;te <code className="font-mono">docker compose up --build</code> ardından <code className="font-mono">bash scripts/generate-traffic.sh</code> (Windows: <code className="font-mono">.\scripts\generate-traffic.ps1</code>) çalıştır.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-teal-700 pt-0.5">05</span>
              <div>
                <div className="font-medium text-slate-900">Ekran Görüntülerini Word Raporuna Yapıştır ve Yükle</div>
                <p className="mt-0.5 text-xs text-slate-600">
                  İndirdiğin <code className="font-mono">Serdar_Bolelli_20232022946_ESOF401_Final.docx</code> dosyasındaki kesikli kutulara ekran görüntülerini ekleyip Sanal Kampüs&apos;e repo linkiyle birlikte yükle.
                </p>
              </div>
            </li>
          </ol>

          <div className="rounded-lg bg-slate-900 p-4 text-slate-100">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>Terminal commands (git push)</span>
              <button
                type="button"
                onClick={copyCommands}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-slate-200 hover:bg-slate-800"
              >
                {copiedCmd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCmd ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="clean-scroll overflow-x-auto font-mono text-xs leading-relaxed">
              {GITHUB_COMMANDS}
            </pre>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Screenshot Evidence Checklist */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">Gerekli Ekran Görüntüsü Listesi</h3>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-700">
              {SCREENSHOT_STEPS.map((step, i) => (
                <li key={step} className="flex gap-2.5">
                  <span className="font-mono font-semibold text-slate-400">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
            <a
              href="https://github.com/SerdarBolelli"
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              Open github.com/SerdarBolelli
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Rubric Table */}
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h3 className="text-sm font-semibold text-slate-900">Grading Rubric Coverage</h3>
              <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums">100 / 100 (+5 Bonus)</span>
            </div>
            <div className="divide-y divide-slate-100">
              {RUBRIC_ROWS.map((row) => (
                <div key={row.criterion} className="flex items-start justify-between gap-3 px-5 py-2.5 text-xs">
                  <div>
                    <div className="font-medium text-slate-900">{row.criterion}</div>
                    <div className="text-slate-500">{row.detail}</div>
                  </div>
                  <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                    {row.max}p
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
