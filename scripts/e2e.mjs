const base = process.env.BASE_URL || 'http://localhost:8080';

async function call(path, { method = 'GET', body, token, cookie } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) headers.cookie = cookie;
  const csrf = cookie?.match(/ep_csrf=([^;]+)/)?.[1];
  if (csrf) headers['x-csrf-token'] = decodeURIComponent(csrf);
  const response = await fetch(base + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${path} ${response.status} ${data.message || ''}`);
  return { data, setCookie };
}

function cookieJar(setCookie) {
  return setCookie.map((line) => line.split(';')[0]).join('; ');
}

const login = await call('/v1/auth/login', {
  method: 'POST',
  body: { email: 'giao.vien@eduplay.local', password: 'EduPlay123!' },
});
const cookie = cookieJar(login.setCookie);
const sets = await call('/v1/content-sets', { cookie });
const content = sets.data[0];
const detail = await call(`/v1/content-sets/${content.id}`, { cookie });
const versionId = detail.data.versions[0].id;
const game = await call('/v1/games', {
  method: 'POST',
  cookie,
  body: { contentVersionId: versionId, templateId: 'knowledge-fighter', title: 'E2E võ' },
});
const published = await call(`/v1/games/${game.data.id}/publish`, { method: 'POST', cookie });
const session = await call('/v1/sessions', {
  method: 'POST',
  cookie,
  body: { gameVersionId: published.data.id, mode: 'HOST_ONLY' },
});
const sessionId = session.data.sessionId;
let view = await call(`/v1/sessions/${sessionId}`, { cookie });
async function command(type, payload = {}) {
  view = await call(`/v1/sessions/${sessionId}/commands`, {
    method: 'POST',
    cookie,
    body: {
      commandId: `${type}-${view.data.projection.revision}-${Math.random()}`,
      expectedRevision: view.data.projection.revision,
      type,
      payload,
    },
  });
}
await command('START');
const hidden = JSON.stringify(
  await call(`/v1/sessions/${sessionId}/snapshot?token=no`, {
    token: session.data.displayToken,
  }).then((r) => r.data.projection),
);
if (hidden.includes('answerSpec') || hidden.includes('Hà Nội là thủ đô'))
  throw new Error('display leaked the explanation');
await command('MANUAL_ASSESS', { teamId: 'team-1', outcome: 'correct' });
await command('MANUAL_ASSESS', { teamId: 'team-2', outcome: 'incorrect' });
await command('LOCK');
await command('SELECT_ACTION', { teamId: 'team-1', action: 'attack' });
await command('END');
const report = await call(`/v1/reports/${sessionId}`, { cookie });
if (report.data.learning.assessedFirst < 1) throw new Error('missing learning evidence');
if (!report.data.game.note.includes('không phải điểm'))
  throw new Error('game results not separated');
const other = await call('/v1/auth/signup', {
  method: 'POST',
  body: {
    name: 'Khác',
    email: `other-${Date.now()}@eduplay.local`,
    password: 'EduPlay123!',
    organizationName: 'Trường khác',
  },
});
const otherCookie = cookieJar(other.setCookie);
const denied = await fetch(base + `/v1/content-sets/${content.id}`, {
  headers: { cookie: otherCookie },
});
if (denied.status !== 403) throw new Error(`tenant isolation failed: ${denied.status}`);
console.log('e2e ok', sessionId, 'hp', report.data.game.standings.map((s) => s.hp).join('/'));
