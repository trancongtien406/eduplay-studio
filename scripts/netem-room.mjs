import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const base = process.env.BASE_URL || 'http://localhost:8080';
const dockerBin = (process.env.DOCKER || 'docker').split(' ');
// Native mode (no Docker): the API runs on this host. tc netem is not used here because it would
// impair the whole host; a local toxiproxy (TOXIPROXY_URL) sits in front of API_UPSTREAM instead.
const toxiproxyUrl = process.env.TOXIPROXY_URL || 'http://127.0.0.1:8474';
const apiUpstream = process.env.API_UPSTREAM || '127.0.0.1:4000';
const hasDocker = await new Promise((resolve) => {
  const child = spawn(dockerBin[0], [...dockerBin.slice(1), 'ps', '-q'], { stdio: 'ignore' });
  child.on('error', () => resolve(false));
  child.on('exit', (code) => resolve(code === 0));
});
const native = process.env.NETEM_NATIVE === '1' || !hasDocker;
const require = createRequire(new URL('../apps/web/package.json', import.meta.url));
const { io } = require('socket.io-client');

async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  const response = await fetch(`${options.origin || base}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text.slice(0, 240) };
  }
  if (!response.ok && !options.allowError)
    throw new Error(`${options.method || 'GET'} ${path} ${response.status} ${text.slice(0, 240)}`);
  return { status: response.status, json, response };
}

function bearer(response) {
  const raw = response.headers.getSetCookie().find((item) => item.startsWith('ep_session='));
  return decodeURIComponent(raw.split(';')[0].slice('ep_session='.length));
}

function run(args) {
  return new Promise((resolve) => {
    const child = spawn(dockerBin[0], [...dockerBin.slice(1), ...args], { stdio: 'inherit' });
    child.on('exit', (code) => resolve(code ?? 1));
  });
}

async function addToxics(upstream, listen) {
  await fetch(`${toxiproxyUrl}/proxies/api`, { method: 'DELETE' }).catch(() => {});
  const created = await fetch(`${toxiproxyUrl}/proxies`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'api', listen, upstream, enabled: true }),
  });
  if (!created.ok) throw new Error(`toxiproxy create ${created.status}`);
  for (const [stream, toxics] of [
    [
      'downstream',
      [
        { name: 'lag', type: 'latency', attributes: { latency: 250, jitter: 80 } },
        {
          name: 'slice',
          type: 'slicer',
          attributes: { average_size: 80, size_variation: 40, delay: 15 },
        },
        { name: 'bw', type: 'bandwidth', attributes: { rate: 64 } },
      ],
    ],
    ['upstream', [{ name: 'lag-up', type: 'latency', attributes: { latency: 120, jitter: 60 } }]],
  ]) {
    for (const toxic of toxics) {
      const res = await fetch(`${toxiproxyUrl}/proxies/api/toxics`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...toxic, stream }),
      });
      if (!res.ok) throw new Error(`toxic ${toxic.name} ${res.status}`);
    }
  }
}

async function impairNative() {
  const version = await fetch(`${toxiproxyUrl}/version`).catch(() => null);
  if (!version?.ok) throw new Error(`no Docker and no toxiproxy at ${toxiproxyUrl}`);
  console.log(
    'native mode: tc netem not applied to the host, using local toxiproxy latency+slicer+bandwidth',
  );
  await addToxics(apiUpstream, '127.0.0.1:8666');
  return async () => {
    await fetch(`${toxiproxyUrl}/proxies/api`, { method: 'DELETE' }).catch(() => {});
  };
}

async function impair(apiName) {
  if (native) return impairNative();
  const tc = await run([
    'run',
    '--rm',
    '--network',
    `container:${apiName}`,
    '--cap-add',
    'NET_ADMIN',
    'alpine:3.20',
    'sh',
    '-c',
    'apk add --no-cache iproute2 >/dev/null && tc qdisc replace dev eth0 root netem delay 200ms 40ms loss 8%',
  ]);
  if (tc === 0)
    return async () => {
      await run([
        'run',
        '--rm',
        '--network',
        `container:${apiName}`,
        '--cap-add',
        'NET_ADMIN',
        'alpine:3.20',
        'sh',
        '-c',
        'apk add --no-cache iproute2 >/dev/null && tc qdisc del dev eth0 root || true',
      ]);
    };
  console.log('tc netem unavailable, using toxiproxy latency');
  const network = await new Promise((resolve, reject) => {
    const child = spawn(dockerBin[0], [
      ...dockerBin.slice(1),
      'inspect',
      '-f',
      '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}',
      apiName,
    ]);
    let out = '';
    child.stdout.on('data', (chunk) => {
      out += chunk;
    });
    child.on('exit', (code) =>
      code === 0 ? resolve(out.trim()) : reject(new Error('inspect failed')),
    );
  });
  await run(['rm', '-f', 'eduplay-toxiproxy']);
  const started = await run([
    'run',
    '-d',
    '--name',
    'eduplay-toxiproxy',
    '--network',
    network,
    '-p',
    '8474:8474',
    '-p',
    '8666:8666',
    'ghcr.io/shopify/toxiproxy:2.9.0',
  ]);
  if (started !== 0) throw new Error('neither tc nor toxiproxy could start');
  await new Promise((resolve) => setTimeout(resolve, 500));
  const created = await fetch('http://127.0.0.1:8474/proxies', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'api',
      listen: '0.0.0.0:8666',
      upstream: `${apiName}:4000`,
      enabled: true,
    }),
  });
  if (!created.ok) throw new Error(`toxiproxy create ${created.status}`);
  await fetch('http://127.0.0.1:8474/proxies/api/toxics', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'lag',
      type: 'latency',
      attributes: { latency: 250, jitter: 80 },
    }),
  });
  await fetch('http://127.0.0.1:8474/proxies/api/toxics', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'slice',
      type: 'slicer',
      attributes: { average_size: 80, size_variation: 40, delay: 15 },
    }),
  });
  return async () => {
    await run(['rm', '-f', 'eduplay-toxiproxy']);
  };
}

const names = native
  ? ''
  : await new Promise((resolve, reject) => {
      const child = spawn(dockerBin[0], [...dockerBin.slice(1), 'ps', '--format', '{{.Names}}']);
      let out = '';
      child.stdout.on('data', (chunk) => {
        out += chunk;
      });
      child.on('exit', (code) =>
        code === 0 ? resolve(out) : reject(new Error('docker ps failed')),
      );
    });
const apiName = names.split('\n').find((name) => name.includes('api'));
if (!native && !apiName) throw new Error('api container not running');

const login = await api('/v1/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: 'giao.vien@eduplay.local', password: 'EduPlay123!' }),
});
const token = bearer(login.response);
const sets = await api('/v1/content-sets', { headers: { authorization: `Bearer ${token}` } });
const detail = await api(`/v1/content-sets/${sets.json[0].id}`, {
  headers: { authorization: `Bearer ${token}` },
});
const game = await api('/v1/games', {
  method: 'POST',
  headers: { authorization: `Bearer ${token}` },
  body: JSON.stringify({
    contentVersionId: detail.json.versions[0].id,
    templateId: 'ocean',
    title: 'Netem ocean',
  }),
});
const published = await api(`/v1/games/${game.json.id}/publish`, {
  method: 'POST',
  headers: { authorization: `Bearer ${token}` },
});
const session = await api('/v1/sessions', {
  method: 'POST',
  headers: { authorization: `Bearer ${token}` },
  body: JSON.stringify({ gameVersionId: published.json.id, mode: 'INDIVIDUAL' }),
});
const avatars = await api(`/v1/sessions/avatars?code=${session.json.joinCode}`);
const joined = await api('/v1/sessions/join', {
  method: 'POST',
  body: JSON.stringify({
    code: session.json.joinCode,
    alias: 'Bi',
    avatarId: avatars.json.avatars.find((item) => item.selectable).id,
  }),
});
const host = await api(`/v1/sessions/${session.json.sessionId}`, {
  headers: { authorization: `Bearer ${token}` },
});
await api(`/v1/sessions/${session.json.sessionId}/commands`, {
  method: 'POST',
  headers: { authorization: `Bearer ${token}` },
  body: JSON.stringify({
    commandId: `start-netem-${session.json.sessionId.slice(0, 8)}`,
    type: 'START',
    expectedRevision: host.json.projection.revision,
    payload: {},
  }),
});
const player = joined.json.token;
const before = await api(`/v1/sessions/${session.json.sessionId}/snapshot`, {
  headers: { authorization: `Bearer ${player}` },
});
const question = before.json.projection.question;
if (!question) throw new Error(`no open question in ${before.json.projection.phase}`);
const optionId = question.options?.[0]?.id ?? (question.input === 'boolean' ? true : 'Hà Nội');
const commandId = `answer-netem-${session.json.sessionId.slice(0, 8)}`;
const cleanup = await impair(apiName);
const origin =
  process.env.NETEM_ORIGIN ||
  (await fetch(`${toxiproxyUrl}/proxies/api`)
    .then((res) => (res.ok ? 'http://127.0.0.1:8666' : base))
    .catch(() => base));
try {
  const socket = io(origin, { auth: { token: player }, transports: ['websocket'], timeout: 8000 });
  await new Promise((resolve, reject) => {
    socket.on('connect', resolve);
    socket.on('connect_error', reject);
  });
  socket.emit('room.subscribe', { sessionId: session.json.sessionId, lastSeenRevision: 0 });
  await new Promise((resolve) => socket.once('room.snapshot', resolve));
  socket.disconnect();
  const again = io(origin, { auth: { token: player }, transports: ['websocket'], timeout: 8000 });
  await new Promise((resolve, reject) => {
    again.on('connect', resolve);
    again.on('connect_error', reject);
  });
  again.emit('room.subscribe', {
    sessionId: session.json.sessionId,
    lastSeenRevision: before.json.projection.revision,
  });
  await new Promise((resolve) => again.once('room.snapshot', resolve));
  const first = await new Promise((resolve) => {
    again.once('command.ack', resolve);
    again.emit('command.submit', {
      sessionId: session.json.sessionId,
      commandId,
      type: 'SUBMIT_ANSWER',
      expectedRevision: before.json.projection.revision,
      payload: { answer: optionId },
    });
  });
  const second = await new Promise((resolve) => {
    again.once('command.ack', resolve);
    again.emit('command.submit', {
      sessionId: session.json.sessionId,
      commandId,
      type: 'SUBMIT_ANSWER',
      expectedRevision: first.revision,
      payload: { answer: optionId },
    });
  });
  again.disconnect();
  if (!second.duplicate)
    throw new Error(`duplicate command was applied again: ${JSON.stringify(second)}`);
  if (second.revision !== first.revision)
    throw new Error(`revision moved on duplicate ${first.revision} -> ${second.revision}`);
  console.log(
    `resilience ok via ${origin === base ? 'tc netem on the api interface' : 'toxiproxy latency+slicer'}: reconnect snapshot, duplicate command stayed at revision ${second.revision}`,
  );
} finally {
  await cleanup();
}
