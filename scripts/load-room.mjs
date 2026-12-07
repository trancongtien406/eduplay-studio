#!/usr/bin/env node
/**
 * One-room load: 40-100 simulated players.
 * Usage: node scripts/load-room.mjs [count]
 * Requires the compose stack on http://localhost:8080.
 */
import http from 'node:http';

const sockets = new http.Agent({ keepAlive: false, maxSockets: 200 });
const base = process.env.LOAD_BASE || 'http://localhost:8080';

function postJson(path, body, headers) {
  const payload = JSON.stringify(body);
  const url = new URL(base + path);
  const started = performance.now();
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method: 'POST',
        agent: sockets,
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(payload),
          ...headers,
        },
      },
      (res) => {
        const ttfb = performance.now() - started;
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString();
          resolve({
            status: res.statusCode ?? 500,
            data: text ? JSON.parse(text) : {},
            ms: performance.now() - started,
            ttfb,
            bytes: Buffer.byteLength(text),
          });
        });
      },
    );
    req.on('error', reject);
    req.end(payload);
  });
}
const count = Math.min(100, Math.max(40, Number(process.argv[2] || process.env.LOAD_N || 40)));

function jar() {
  const cookies = new Map();
  return {
    csrf() {
      return cookies.get('ep_csrf');
    },
    async call(path, init = {}) {
      const headers = new Headers(init.headers || {});
      if ([...cookies].length)
        headers.set('cookie', [...cookies].map(([key, value]) => `${key}=${value}`).join('; '));
      if (init.body) headers.set('content-type', 'application/json');
      if (cookies.get('ep_csrf') && init.method && init.method !== 'GET')
        headers.set('x-csrf-token', cookies.get('ep_csrf'));
      const started = performance.now();
      const response = await fetch(base + path, { ...init, headers });
      const raw = response.headers.getSetCookie?.() || [];
      for (const line of raw) {
        const pair = line.split(';')[0] || '';
        const eq = pair.indexOf('=');
        if (eq > 0) cookies.set(pair.slice(0, eq), pair.slice(eq + 1));
      }
      const data = await response.json().catch(() => ({}));
      return { status: response.status, data, ms: performance.now() - started };
    },
  };
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[Math.max(0, index)]);
}

const teacher = jar();
const login = await teacher.call('/v1/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: 'giao.vien@eduplay.local', password: 'EduPlay123!' }),
});
if (login.status !== 200 && login.status !== 201)
  throw new Error(`login ${login.status} ${JSON.stringify(login.data)}`);

const sets = await teacher.call('/v1/content-sets');
const setId = sets.data.find((row) => row.title === 'Việt Nam quanh em')?.id || sets.data[0]?.id;
const detail = await teacher.call(`/v1/content-sets/${setId}`);
const versionId = detail.data.versions[0].id;
const game = await teacher.call('/v1/games', {
  method: 'POST',
  body: JSON.stringify({
    contentVersionId: versionId,
    templateId: 'knowledge-race',
    title: `Tải ${count}`,
  }),
});
const published = await teacher.call(`/v1/games/${game.data.id}/publish`, { method: 'POST' });
const session = await teacher.call('/v1/sessions', {
  method: 'POST',
  body: JSON.stringify({ gameVersionId: published.data.id, mode: 'INDIVIDUAL' }),
});
const code = session.data.joinCode;

const preview = await teacher.call(`/v1/sessions/avatars?code=${code}`);
const avatars = preview.data.avatars.map((avatar) => avatar.id);
const players = [];
const joinMs = [];
for (let index = 0; index < count; index += 1) {
  const avatarId = index < avatars.length ? avatars[index] : avatars[index % avatars.length];
  const started = performance.now();
  const joined = await fetch(`${base}/v1/sessions/join`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, alias: `HS${index + 1}`, avatarId }),
  });
  const data = await joined.json();
  joinMs.push(performance.now() - started);
  if (!joined.ok) throw new Error(`join ${index} ${joined.status} ${JSON.stringify(data)}`);
  players.push(data);
}

let host = await teacher.call(`/v1/sessions/${session.data.sessionId}`);
async function command(
  token,
  type,
  payload,
  revision = host.data.projection.revision,
  commandId = `${type}-${token?.slice?.(0, 6) || 'host'}-${revision}-${Math.random().toString(16).slice(2)}`,
) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  else {
    headers.cookie = `ep_session=${''}`;
  }
  const response = token
    ? await postJson(
        `/v1/sessions/${session.data.sessionId}/commands`,
        { commandId, expectedRevision: revision, type, payload },
        headers,
      )
    : await teacher.call(`/v1/sessions/${session.data.sessionId}/commands`, {
        method: 'POST',
        body: JSON.stringify({ commandId, expectedRevision: revision, type, payload }),
      });
  return {
    status: response.status,
    data: response.data,
    ms: response.ms,
    ttfb: response.ttfb,
    bytes: response.bytes ?? 0,
  };
}

host = await teacher.call(`/v1/sessions/${session.data.sessionId}`);
const started = await command(
  null,
  'START',
  {},
  host.data.projection.revision,
  `start-${Date.now()}`,
);
if (started.status >= 400)
  throw new Error(`start ${started.status} ${JSON.stringify(started.data)}`);
host = await teacher.call(`/v1/sessions/${session.data.sessionId}`);
const question = host.data.projection.question;
const answer = question.options?.[0]?.id ?? true;
const revision = host.data.projection.revision;

const submitMs = [];
const ttfbMs = [];
const submitBytes = [];
const answering = players.slice(0, -1);
await Promise.all(
  answering.map(async (player, index) => {
    let rev = revision;
    let result = null;
    for (let attempt = 0; attempt < count + 24; attempt += 1) {
      result = await command(
        player.token,
        'SUBMIT_ANSWER',
        { answer },
        rev,
        `answer-${String(index).padStart(3, '0')}`,
      );
      if (result.status < 400 || result.data.duplicate) {
        submitMs.push(result.ms);
        if (result.ttfb) ttfbMs.push(result.ttfb);
        if (result.bytes) submitBytes.push(result.bytes);
        return;
      }
      if (result.data.error === 'REVISION_CONFLICT') {
        rev = result.data.revision;
        continue;
      }
      throw new Error(`submit ${index} ${result.status} ${JSON.stringify(result.data)}`);
    }
    throw new Error(`submit ${index} still conflicting ${JSON.stringify(result?.data)}`);
  }),
);

const duplicate = await command(
  players[0].token,
  'SUBMIT_ANSWER',
  { answer },
  revision,
  'answer-000',
);
const snap = await fetch(`${base}/v1/sessions/${session.data.sessionId}/snapshot`, {
  headers: { authorization: `Bearer ${players[1].token}` },
});
const snapshot = await snap.json();
host = await teacher.call(`/v1/sessions/${session.data.sessionId}`);
const paused = await command(
  null,
  'PAUSE',
  {},
  host.data.projection.revision,
  `pause-${Date.now()}`,
);
host = await teacher.call(`/v1/sessions/${session.data.sessionId}`);
const resumed = await command(
  null,
  'RESUME',
  {},
  host.data.projection.revision,
  `resume-${Date.now()}`,
);
host = await teacher.call(`/v1/sessions/${session.data.sessionId}`);
const locked = await command(null, 'LOCK', {}, host.data.projection.revision, `lock-${Date.now()}`);
host = await teacher.call(`/v1/sessions/${session.data.sessionId}`);
const late = await command(
  players[players.length - 1].token,
  'SUBMIT_ANSWER',
  { answer },
  host.data.projection.revision,
  `late-${Date.now()}`,
);
const transferred = await teacher.call(`/v1/sessions/${session.data.sessionId}/transfer`, {
  method: 'POST',
  body: JSON.stringify({ email: 'hieu.truong@eduplay.local' }),
});

const report = {
  at: new Date().toISOString(),
  players: count,
  joinP50ms: percentile(joinMs, 50),
  joinP95ms: percentile(joinMs, 95),
  submitP50ms: percentile(submitMs, 50),
  submitP95ms: percentile(submitMs, 95),
  ttfbP50ms: percentile(ttfbMs, 50),
  ttfbP95ms: percentile(ttfbMs, 95),
  ackBytesP50: percentile(submitBytes, 50),
  duplicateRejected: duplicate.status >= 400 || duplicate.data.duplicate === true,
  reconnectRevision: snapshot.projection?.revision ?? snapshot.revision ?? null,
  pause: paused.status,
  resume: resumed.status,
  lock: locked.status,
  lateCommand: late.data.error || late.status,
  ownerHandoff: transferred.status,
  newHost: transferred.data.hostUserId || null,
};

const problems = [];
if (!report.duplicateRejected) problems.push('duplicate was applied again');
if (!report.reconnectRevision) problems.push('reconnect snapshot had no revision');
if (report.pause >= 400) problems.push(`pause ${report.pause}`);
if (report.resume >= 400) problems.push(`resume ${report.resume}`);
if (report.lock >= 400) problems.push(`lock ${report.lock}`);
if (typeof report.lateCommand === 'number' && report.lateCommand < 400)
  problems.push('late command was accepted');
if (report.submitP95ms > 300) problems.push(`submit p95 ${report.submitP95ms} ms is over 300`);
if (report.ownerHandoff >= 400)
  problems.push(`transfer ${report.ownerHandoff} ${JSON.stringify(transferred.data)}`);
console.log(JSON.stringify(report, null, 2));
if (problems.length) throw new Error(problems.join('; '));
const doc = `# Tải phòng

Chạy \`node scripts/load-room.mjs ${count}\` lúc ${report.at}.

| Chỉ số | Giá trị |
| --- | --- |
| Người chơi mô phỏng | ${report.players} |
| Vào phòng p50 | ${report.joinP50ms} ms |
| Vào phòng p95 | ${report.joinP95ms} ms |
| Gửi đáp án p50 | ${report.submitP50ms} ms |
| Gửi đáp án p95 | ${report.submitP95ms} ms |
| Lệnh trùng bị chặn hoặc không cộng lần hai | ${report.duplicateRejected} |
| Reconnect nhận revision | ${report.reconnectRevision} |
| Pause HTTP | ${report.pause} |
| Resume HTTP | ${report.resume} |
| Lock HTTP | ${report.lock} |
| Lệnh muộn | ${report.lateCommand} |
| Chuyển chủ HTTP | ${report.ownerHandoff} |

Script nhận số người từ 40 đến 100. Không cộng giờ: đáp án phải kịp đồng hồ câu hỏi. p95 ACK phải không quá 300 ms. Lệnh muộn sau khi chốt phải bị từ chối. Chuyển chủ chỉ dành cho giáo viên cùng trường.
`;
await import('node:fs').then((fs) =>
  fs.writeFileSync(new URL('../docs/load-test.md', import.meta.url), doc),
);
console.log('wrote docs/load-test.md');
