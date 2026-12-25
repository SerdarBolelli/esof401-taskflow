#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"
ROUNDS="${2:-5}"

echo "Generating TaskFlow traffic against ${BASE_URL} (${ROUNDS} rounds)..."

for i in $(seq 1 "${ROUNDS}"); do
  echo "Round ${i}/${ROUNDS}"
  curl -sf "${BASE_URL}/health" > /dev/null
  curl -sf "${BASE_URL}/api/tasks" > /dev/null

  CREATED_ID=$(curl -sf -X POST "${BASE_URL}/api/tasks" \
    -H "Content-Type: application/json" \
    -d "{\"title\":\"Traffic task #${i}\",\"description\":\"Automated smoke test\",\"priority\":\"medium\",\"category\":\"Monitoring\"}" \
    | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.id ?? '');")

  if [[ -n "${CREATED_ID}" ]]; then
    curl -sf -X PATCH "${BASE_URL}/api/tasks/${CREATED_ID}" \
      -H "Content-Type: application/json" \
      -d '{"done":true}' > /dev/null
    curl -sf -X DELETE "${BASE_URL}/api/tasks/${CREATED_ID}" > /dev/null
  fi

  # Controlled 404 warning & 500 error & slow latency spike
  curl -s -o /dev/null -X PATCH "${BASE_URL}/api/tasks/missing-id-${i}" \
    -H "Content-Type: application/json" -d '{"done":true}' || true
  curl -s -o /dev/null "${BASE_URL}/api/tasks/simulate-error" || true
  curl -sf "${BASE_URL}/api/tasks/simulate-slow" > /dev/null
  sleep 1
done

echo "Done! Check:"
echo "  Prometheus: http://localhost:9090/targets"
echo "  Grafana:    http://localhost:3001 (Dashboard: ESOF401 TaskFlow — Serdar Bolelli)"
