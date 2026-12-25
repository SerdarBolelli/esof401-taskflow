import { forwardRef } from 'react';

export const ARCHITECTURE_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 560" width="1120" height="560" font-family="Plus Jakarta Sans, Arial, sans-serif">
  <defs>
    <marker id="arrow-slate" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
    <marker id="arrow-teal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f766e"/>
    </marker>
    <marker id="arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#b45309"/>
    </marker>
  </defs>

  <rect width="1120" height="560" fill="#f8fafc"/>
  <rect x="20" y="20" width="1080" height="520" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>

  <text x="52" y="62" font-size="20" font-weight="700" fill="#0f172a">ESOF401 TaskFlow — Deployment &amp; Observability Architecture</text>
  <text x="52" y="84" font-size="13" fill="#475569">Serdar Bolelli · Student ID: 20232022946 · Docker Compose · GitHub Actions · Prometheus · Loki · Grafana</text>
  <line x1="52" y1="100" x2="1068" y2="100" stroke="#e2e8f0" stroke-width="1"/>

  <!-- Column 1: CI/CD -->
  <rect x="52" y="128" width="236" height="364" rx="10" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1"/>
  <text x="72" y="156" font-size="11" font-weight="700" fill="#334155">PHASE 1–2 · CODE &amp; CI/CD</text>

  <rect x="72" y="176" width="196" height="72" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="90" y="204" font-size="14" font-weight="700" fill="#0f172a">GitHub Repository</text>
  <text x="90" y="224" font-size="11.5" fill="#475569">SerdarBolelli/esof401-taskflow</text>
  <text x="90" y="239" font-size="10.5" fill="#64748b">Source · Dockerfile · Tests · YAML</text>

  <line x1="170" y1="248" x2="170" y2="282" stroke="#475569" stroke-width="1.6" marker-end="url(#arrow-slate)"/>
  <text x="178" y="269" font-size="10.5" fill="#475569">push / PR</text>

  <rect x="72" y="286" width="196" height="92" rx="8" fill="#ffffff" stroke="#0f766e" stroke-width="1.5"/>
  <text x="90" y="313" font-size="14" font-weight="700" fill="#0f766e">GitHub Actions</text>
  <text x="90" y="333" font-size="11.5" fill="#334155">1. Build (Vite + esbuild)</text>
  <text x="90" y="349" font-size="11.5" fill="#334155">2. Test (node:test suite)</text>
  <text x="90" y="365" font-size="11.5" fill="#334155">3. Package Docker Image</text>

  <line x1="170" y1="378" x2="170" y2="412" stroke="#475569" stroke-width="1.6" marker-end="url(#arrow-slate)"/>

  <rect x="72" y="416" width="196" height="58" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/>
  <text x="90" y="442" font-size="13.5" font-weight="700" fill="#0f172a">GHCR Registry</text>
  <text x="90" y="460" font-size="11" fill="#475569">ghcr.io/serdarbolelli/...</text>

  <!-- Arrow from CI/CD to Runtime -->
  <line x1="288" y1="332" x2="342" y2="332" stroke="#0f766e" stroke-width="2" marker-end="url(#arrow-teal)"/>
  <text x="295" y="322" font-size="10" font-weight="600" fill="#0f766e">image</text>

  <!-- Runtime Container Boundary -->
  <rect x="346" y="128" width="722" height="364" rx="10" fill="#f8fafc" stroke="#0f766e" stroke-width="1.5" stroke-dasharray="6 4"/>
  <text x="366" y="156" font-size="11" font-weight="700" fill="#0f766e">DOCKER COMPOSE BRIDGE NETWORK — observability</text>

  <!-- TaskFlow App -->
  <rect x="368" y="216" width="212" height="196" rx="8" fill="#ffffff" stroke="#0f766e" stroke-width="1.8"/>
  <rect x="368" y="216" width="212" height="38" rx="8" fill="#0f766e"/>
  <rect x="368" y="240" width="212" height="14" fill="#0f766e"/>
  <text x="384" y="240" font-size="13.5" font-weight="700" fill="#ffffff">taskflow-app (:3000)</text>
  <text x="384" y="276" font-size="11.5" font-weight="600" fill="#0f172a">Node.js · Express · TS</text>
  <line x1="384" y1="288" x2="564" y2="288" stroke="#e2e8f0" stroke-width="1"/>
  <text x="384" y="310" font-size="11" fill="#334155">GET  /health  (status + ID)</text>
  <text x="384" y="329" font-size="11" fill="#334155">GET  /metrics (Prometheus)</text>
  <text x="384" y="348" font-size="11" fill="#334155">CRUD /api/tasks</text>
  <text x="384" y="367" font-size="11" fill="#334155">GET  /simulate-error (500)</text>
  <text x="384" y="386" font-size="11" fill="#334155">GET  /simulate-slow (650ms)</text>
  <text x="384" y="403" font-size="10.5" fill="#64748b">Writes JSON → /app/logs/app.log</text>

  <!-- Prometheus -->
  <rect x="652" y="182" width="182" height="108" rx="8" fill="#ffffff" stroke="#0f172a" stroke-width="1.3"/>
  <text x="670" y="210" font-size="14" font-weight="700" fill="#0f172a">Prometheus (:9090)</text>
  <text x="670" y="232" font-size="11" fill="#475569">Scrapes /metrics every 10s</text>
  <text x="670" y="250" font-size="11" fill="#475569">Loads alerts.yml rules</text>
  <text x="670" y="270" font-size="10.5" fill="#64748b">Retention: 7 days TSDB</text>

  <!-- Promtail -->
  <rect x="652" y="316" width="182" height="68" rx="8" fill="#ffffff" stroke="#b45309" stroke-width="1.3"/>
  <text x="670" y="342" font-size="13.5" font-weight="700" fill="#b45309">Promtail</text>
  <text x="670" y="360" font-size="11" fill="#475569">Tails /var/log/taskflow/*.log</text>
  <text x="670" y="374" font-size="10.5" fill="#64748b">Labels: level, student_id</text>

  <!-- Loki -->
  <rect x="652" y="404" width="182" height="72" rx="8" fill="#ffffff" stroke="#b45309" stroke-width="1.3"/>
  <text x="670" y="430" font-size="13.5" font-weight="700" fill="#b45309">Grafana Loki (:3100)</text>
  <text x="670" y="449" font-size="11" fill="#475569">Bonus Phase 4 · Log Store</text>
  <text x="670" y="465" font-size="10.5" fill="#64748b">TSDB v13 · 168h retention</text>

  <!-- Metrics flow arrow -->
  <path d="M 580 264 L 620 264 L 620 236 L 648 236" fill="none" stroke="#0f766e" stroke-width="1.8" marker-end="url(#arrow-teal)"/>
  <text x="588" y="255" font-size="10" font-weight="600" fill="#0f766e">scrape</text>

  <!-- Log flow arrow -->
  <path d="M 580 350 L 648 350" fill="none" stroke="#b45309" stroke-width="1.8" marker-end="url(#arrow-amber)"/>
  <text x="588" y="341" font-size="10" font-weight="600" fill="#b45309">JSON</text>

  <!-- Promtail -> Loki -->
  <line x1="743" y1="384" x2="743" y2="401" stroke="#b45309" stroke-width="1.8" marker-end="url(#arrow-amber)"/>

  <!-- Grafana -->
  <rect x="886" y="232" width="160" height="196" rx="8" fill="#0f172a" stroke="#0f172a" stroke-width="1.5"/>
  <text x="904" y="264" font-size="15" font-weight="700" fill="#ffffff">Grafana (:3001)</text>
  <line x1="904" y1="278" x2="1028" y2="278" stroke="#334155" stroke-width="1"/>
  <text x="904" y="302" font-size="11" fill="#e2e8f0">Auto-Provisioned</text>
  <text x="904" y="320" font-size="11" fill="#cbd5e1">• Prometheus DS</text>
  <text x="904" y="338" font-size="11" fill="#cbd5e1">• Loki DS (LogQL)</text>
  <line x1="904" y1="354" x2="1028" y2="354" stroke="#334155" stroke-width="1"/>
  <text x="904" y="376" font-size="11" font-weight="600" fill="#5eead4">7-Panel Dashboard</text>
  <text x="904" y="394" font-size="10.5" fill="#cbd5e1">Rate · Latency · Errors</text>
  <text x="904" y="410" font-size="10.5" fill="#cbd5e1">Live JSON Log Stream</text>

  <!-- Prometheus -> Grafana -->
  <path d="M 834 236 L 860 236 L 860 296 L 882 296" fill="none" stroke="#0f766e" stroke-width="1.8" marker-end="url(#arrow-teal)"/>
  <text x="838" y="228" font-size="9.5" font-weight="600" fill="#0f766e">PromQL</text>

  <!-- Loki -> Grafana -->
  <path d="M 834 440 L 860 440 L 860 368 L 882 368" fill="none" stroke="#b45309" stroke-width="1.8" marker-end="url(#arrow-amber)"/>
  <text x="840" y="454" font-size="9.5" font-weight="600" fill="#b45309">LogQL</text>

  <!-- Legend -->
  <text x="52" y="520" font-size="11" fill="#475569">Legend:</text>
  <line x1="104" y1="516" x2="132" y2="516" stroke="#475569" stroke-width="2"/>
  <text x="138" y="520" font-size="11" fill="#475569">Source &amp; CI/CD flow</text>
  <line x1="264" y1="516" x2="292" y2="516" stroke="#0f766e" stroke-width="2"/>
  <text x="298" y="520" font-size="11" fill="#0f766e">Metrics (PromQL) &amp; container image</text>
  <line x1="516" y1="516" x2="544" y2="516" stroke="#b45309" stroke-width="2"/>
  <text x="550" y="520" font-size="11" fill="#b45309">Structured JSON Logs (LogQL)</text>
</svg>`;

export async function renderArchitecturePngBase64(): Promise<string> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([ARCHITECTURE_SVG_STRING], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 2240;
        canvas.height = 1120;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngData = canvas.toDataURL('image/png');
        URL.revokeObjectURL(url);
        resolve(pngData);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export const ArchitectureDiagram = forwardRef<HTMLDivElement>((_props, ref) => {
  return (
    <div ref={ref} className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <div className="min-w-[760px]" dangerouslySetInnerHTML={{ __html: ARCHITECTURE_SVG_STRING }} />
    </div>
  );
});

ArchitectureDiagram.displayName = 'ArchitectureDiagram';
