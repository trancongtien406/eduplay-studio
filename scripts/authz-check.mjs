const base = process.env.BASE_URL || 'http://localhost:8080';

async function call(path, { method = 'GET', token, body, ip } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (ip) headers['x-forwarded-for'] = ip;
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  return { status: response.status, json };
}

function cookieToken(response) {
  const list =
    typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  const raw = list.find((item) => item.startsWith('ep_session='));
  if (!raw) throw new Error('missing session cookie');
  return decodeURIComponent(raw.split(';')[0].slice('ep_session='.length));
}

async function signup(tag) {
  const response = await fetch(`${base}/v1/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `203.0.113.${tag}` },
    body: JSON.stringify({
      email: `authz-${tag}-${Date.now()}@eduplay.local`,
      password: 'EduPlay123!',
      name: `Authz ${tag}`,
      organizationName: `Trường ${tag}`,
    }),
  });
  if (!response.ok) throw new Error(`signup ${tag} ${response.status} ${await response.text()}`);
  return cookieToken(response);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const teacher = cookieToken(
  await fetch(`${base}/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'giao.vien@eduplay.local', password: 'EduPlay123!' }),
  }),
);
const other = await signup(20);
const sets = await call('/v1/content-sets', { token: teacher });
assert(sets.status === 200 && sets.json.length > 0, 'teacher cannot list own content');
const foreign = await call(`/v1/content-sets/${sets.json[0].id}`, { token: other });
assert(foreign.status === 403, `other org read content ${foreign.status}`);
const hidden = await call('/v1/content-sets', { token: other });
assert(
  hidden.status === 200 && !hidden.json.some((row) => row.id === sets.json[0].id),
  'content leaked across orgs',
);
const anon = await call('/v1/sessions');
assert(anon.status === 401, `anonymous sessions ${anon.status}`);
const platform = await call('/v1/platform/overview', { token: teacher });
assert(platform.status === 403, `teacher platform ${platform.status}`);
const player = await call('/v1/reports/not-a-session', { token: 'not-a-token' });
assert(player.status === 401, `bad token report ${player.status}`);
const upload = await call(`/v1/content-sets/${sets.json[0].id}/imports`, {
  method: 'POST',
  token: teacher,
  body: {
    filename: 'notes.exe',
    dataBase64: Buffer.from('not a document'.repeat(4)).toString('base64'),
  },
});
assert(upload.status === 400, `exe upload ${upload.status}`);
const macro = Buffer.concat([
  Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  Buffer.from('vbaProject.bin'),
  Buffer.alloc(40),
]);
const macroUpload = await call(`/v1/content-sets/${sets.json[0].id}/imports`, {
  method: 'POST',
  token: teacher,
  body: { filename: 'macro.docx', dataBase64: macro.toString('base64') },
});
assert(macroUpload.status === 400, `macro upload ${macroUpload.status}`);

let limited = 0;
for (let i = 0; i < 12; i += 1) {
  const attempt = await call('/v1/auth/login', {
    method: 'POST',
    ip: '198.51.100.40',
    body: { email: 'nobody-rate@eduplay.local', password: 'wrong-password' },
  });
  if (attempt.status === 429) limited = i + 1;
}
assert(limited > 0, 'login rate limit did not trip');
const still = await call('/v1/auth/login', {
  method: 'POST',
  body: { email: 'giao.vien@eduplay.local', password: 'EduPlay123!' },
});
assert(
  still.status === 201 || still.status === 200,
  `teacher locked by another email ${still.status}`,
);
console.log(`authz ok: cross-org 403, upload rejected, login rate limit at attempt ${limited}`);
