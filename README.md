# ESOF401 — TaskFlow: From Code to Production

**Student:** Serdar Bolelli  
**Student ID:** `20232022946`  
**Course:** ESOF401 — Software Deployment and Maintenance  
**Instructor:** Volkan Abur, PhD, PMP  
**Institution:** İstanbul Nişantaşı University (2026–27)

TaskFlow is a containerized Node.js (Express + TypeScript) task management API and observability web interface packaged with **Docker & Docker Compose**, built/tested/packaged automatically via **GitHub Actions**, monitored with **Prometheus & Grafana**, and centralized for structured JSON logging with **Grafana Loki + Promtail** (optional 4th bonus phase).

---

## Architecture

```text
GitHub Repo (SerdarBolelli/esof401-taskflow)
        │
        ▼ push / pull_request
GitHub Actions (.github/workflows/ci-cd.yml)
  [build] ──► [test] ──► [package Docker image + GHCR]
        │
        ▼ docker compose up --build
┌──────────────────────────────────────────────────────────┐
│ Docker Bridge Network: observability                     │
│                                                          │
│  taskflow-app (:3000)                                    │
│    ├── /health    (JSON status + student metadata)       │
│    ├── /metrics   (Prometheus text format)               │
│    ├── /api/tasks (CRUD + simulate-error / simulate-slow)│
│    └── JSON logs  ──► shared volume (/app/logs/app.log)  │
│          │                         │                     │
│          ▼ scrape (10s)            ▼ tail + parse labels │
│     Prometheus (:9090)        Promtail                   │
│       + alerts.yml                 │ push                │
│          │                         ▼                     │
│          │                   Loki (:3100)                │
│          └──────────┬──────────────┘                     │
│                     ▼ auto-provisioned                   │
│                Grafana (:3001)                           │
│      Dashboard: "ESOF401 TaskFlow — Serdar Bolelli"      │
└──────────────────────────────────────────────────────────┘
```

---

## Chosen Tools & Phases

| Phase | Tool | Alternative | Why Chosen |
|---|---|---|---|
| Packaging | **Docker & Docker Compose** | Podman | Standard industry toolchain, clean multi-stage Alpine build, built-in healthcheck dependency ordering. |
| Deployment (CI/CD) | **GitHub Actions** | Jenkins | Zero server maintenance, free hosted runners for public repos, native GHCR publishing. |
| Monitoring | **Prometheus & Grafana** | Datadog / manual checks | Pull-based `/metrics` scraping, PromQL alert rules, rich auto-provisioned dashboards. |
| Logging *(Bonus)* | **Grafana Loki + Promtail** | ELK Stack / Graylog | Much lower RAM footprint than ELK/Graylog; integrates natively into the same Grafana UI. |

---

## Quick Start (One Command)

Prerequisites: **Docker Desktop** (or Docker Engine + Compose v2) with at least 4–8 GB RAM.

```bash
git clone https://github.com/SerdarBolelli/esof401-taskflow.git
cd esof401-taskflow
docker compose up --build
```

Wait ~20 seconds until all 5 containers report healthy, then open:

| Service | URL | Notes |
|---|---|---|
| **TaskFlow Web & API** | http://localhost:3000 | Task board, live logs, metrics, architecture, `.docx` report export |
| **Health Endpoint** | http://localhost:3000/health | Shows `student: "Serdar Bolelli"` and `student_id: "20232022946"` |
| **Prometheus Metrics** | http://localhost:3000/metrics | Raw Prometheus text exposition format |
| **Prometheus UI** | http://localhost:9090/targets | Verify `taskflow-api` target is **UP** and check `/alerts` |
| **Grafana UI** | http://localhost:3001 | Default local login: `admin` / `taskflow-local` (override via `.env`) |
| **Loki API** | http://localhost:3100/ready | Log ingestion backend (query via Grafana Explore) |

---

## Generate Traffic (Normal, Errors & Latency)

**macOS / Linux / Git Bash:**
```bash
bash scripts/generate-traffic.sh http://localhost:3000 5
```

**Windows PowerShell:**
```powershell
.\scripts\generate-traffic.ps1 -BaseUrl http://localhost:3000 -Rounds 5
```

---

## Useful LogQL Queries (Grafana → Explore → Loki)

- All TaskFlow logs:
  ```logql
  {service="taskflow-api"}
  ```
- Only Error logs (`5xx`):
  ```logql
  {service="taskflow-api", level="error"}
  ```
- Only Warning logs (`404`, validation, slow requests):
  ```logql
  {service="taskflow-api", level="warn"}
  ```
- Filter by Student ID:
  ```logql
  {student_id="20232022946"}
  ```

---

## Local Development & Automated Tests

```bash
npm install
npm run lint    # TypeScript type-check
npm test        # Automated API & Prometheus metrics tests (node:test)
npm run build   # Build Vite frontend + esbuild server bundle
npm run dev     # Start dev server on http://localhost:3000
```

---

## Security & Hygiene

- No API keys, tokens, or passwords are committed to this repository.
- Docker container runs as the non-root `node` user.
- Grafana local admin credentials are configured via environment variables (`GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD`).
- See `.env.example` for optional overrides.

---

## Stop & Clean Up

```bash
docker compose down -v
```
