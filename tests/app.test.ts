import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server/app.ts';

let server: http.Server;
let baseUrl: string;

before(async () => {
  const { app } = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

test('GET /health returns ok status and student identity', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.status, 'ok');
  assert.equal(body.student, 'Serdar Bolelli');
  assert.equal(body.student_id, '20232022946');
});

test('CRUD lifecycle works for /api/tasks', async () => {
  const createRes = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Pipeline verification task',
      description: 'Created during automated npm test run',
      priority: 'high',
      category: 'CI/CD',
    }),
  });
  assert.equal(createRes.status, 201);
  const created = (await createRes.json()) as { id: string; done: boolean };
  assert.ok(created.id);
  assert.equal(created.done, false);

  const listRes = await fetch(`${baseUrl}/api/tasks`);
  assert.equal(listRes.status, 200);
  const listBody = (await listRes.json()) as { items: { id: string }[] };
  assert.ok(listBody.items.some((t) => t.id === created.id));

  const patchRes = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ done: true }),
  });
  assert.equal(patchRes.status, 200);
  const patched = (await patchRes.json()) as { done: boolean };
  assert.equal(patched.done, true);

  const deleteRes = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
    method: 'DELETE',
  });
  assert.equal(deleteRes.status, 200);
});

test('POST /api/tasks rejects invalid input with 400', async () => {
  const res = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'x' }),
  });
  assert.equal(res.status, 400);
});

test('PATCH /api/tasks/:id returns 404 for unknown task', async () => {
  const res = await fetch(`${baseUrl}/api/tasks/does-not-exist`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ done: true }),
  });
  assert.equal(res.status, 404);
});

test('GET /api/tasks/simulate-error returns controlled 500 error', async () => {
  const res = await fetch(`${baseUrl}/api/tasks/simulate-error`);
  assert.equal(res.status, 500);
  const body = (await res.json()) as { error_code: string };
  assert.equal(body.error_code, 'ERR_SIMULATED_TIMEOUT');
});

test('GET /metrics exposes Prometheus metrics', async () => {
  const res = await fetch(`${baseUrl}/metrics`);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.match(text, /taskflow_http_requests_total/);
  assert.match(text, /taskflow_http_request_duration_seconds/);
  assert.match(text, /taskflow_tasks_total/);
});
