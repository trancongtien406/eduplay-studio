import AxeBuilder from '@axe-core/playwright';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.BASE_URL || 'http://localhost:8080';
const email = process.env.EDUPLAY_EMAIL || 'giao.vien@eduplay.local';
const password = process.env.EDUPLAY_PASSWORD || 'EduPlay123!';

async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  const response = await fetch(`${base}${path}`, { ...options, headers });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!response.ok)
    throw new Error(`${options.method || 'GET'} ${path} ${response.status} ${text.slice(0, 180)}`);
  return { json, response };
}

function sessionCookie(response) {
  const list = response.headers.getSetCookie();
  return list.map((item) => item.split(';')[0]).join('; ');
}

async function openRoom() {
  const login = await api('/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  const cookie = sessionCookie(login.response);
  const auth = { cookie, authorization: `Bearer ${cookieToken(login.response)}` };
  const sets = await api('/v1/content-sets', { headers: { authorization: auth.authorization } });
  const detail = await api(`/v1/content-sets/${sets.json[0].id}`, {
    headers: { authorization: auth.authorization },
  });
  const versionId = detail.json.versions[0].id;
  const game = await api('/v1/games', {
    method: 'POST',
    headers: { authorization: auth.authorization },
    body: JSON.stringify({
      contentVersionId: versionId,
      templateId: 'mage-war',
      title: 'A11y mage',
    }),
  });
  const published = await api(`/v1/games/${game.json.id}/publish`, {
    method: 'POST',
    headers: { authorization: auth.authorization },
  });
  const session = await api('/v1/sessions', {
    method: 'POST',
    headers: { authorization: auth.authorization },
    body: JSON.stringify({ gameVersionId: published.json.id, mode: 'INDIVIDUAL' }),
  });
  const avatars = await api(`/v1/sessions/avatars?code=${session.json.joinCode}`);
  const avatarId = avatars.json.avatars.find((item) => item.selectable)?.id;
  const joined = await api('/v1/sessions/join', {
    method: 'POST',
    body: JSON.stringify({ code: session.json.joinCode, alias: 'Lan', avatarId }),
  });
  const host = await api(`/v1/sessions/${session.json.sessionId}`, {
    headers: { authorization: auth.authorization },
  });
  await api(`/v1/sessions/${session.json.sessionId}/commands`, {
    method: 'POST',
    headers: { authorization: auth.authorization },
    body: JSON.stringify({
      commandId: `start-${session.json.sessionId}`,
      type: 'START',
      expectedRevision: host.json.projection.revision,
      payload: {},
    }),
  });
  return {
    cookie,
    sessionId: session.json.sessionId,
    joinCode: session.json.joinCode,
    displayToken: session.json.displayToken,
    playerToken: joined.json.token,
  };
}

function cookieToken(response) {
  const raw = response.headers.getSetCookie().find((item) => item.startsWith('ep_session='));
  return decodeURIComponent(raw.split(';')[0].slice('ep_session='.length));
}

async function axe(page, name) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const bad = result.violations.filter(
    (item) => item.impact === 'serious' || item.impact === 'critical',
  );
  if (bad.length) {
    const detail = bad
      .map((item) => `${item.id} (${item.impact}) ${item.nodes[0]?.html?.slice(0, 140)}`)
      .join('\n');
    throw new Error(`${name}\n${detail}`);
  }
  console.log(`axe ok ${name}: ${result.passes.length} passes`);
}

async function login(page) {
  await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.waitForURL('**/studio');
}

const room = await openRoom();
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await context.addCookies([{ name: 'ep_session', value: cookieValue(room.cookie), url: base }]);
await axe(await visit(page, '/login', false), 'login');
await login(page);
await axe(page, 'studio');
await visit(page, '/join');
await axe(page, 'join');
await visit(page, `/play/${room.sessionId}`);
await page.evaluate(
  (token) => sessionStorage.setItem(`eduplay-token-${location.pathname.split('/').pop()}`, token),
  room.playerToken,
);
await page.reload({ waitUntil: 'networkidle' });
await page.getByRole('heading', { name: /Câu/ }).waitFor();
await axe(page, 'player');
await visit(page, `/display/${room.sessionId}?token=${encodeURIComponent(room.displayToken)}`);
await page.getByRole('heading', { name: /Câu/ }).waitFor();
await axe(page, 'display');
await visit(page, `/studio/reports/${room.sessionId}`);
await page
  .getByRole('heading', { name: /Bằng chứng học tập|Learning evidence/ })
  .waitFor({ timeout: 8000 })
  .catch(async (error) => {
    console.log(await page.locator('body').innerText());
    throw error;
  });
await axe(page, 'report');
await visit(page, '/studio/admin');
await page
  .getByText(/quản trị trường|Đang tải/i)
  .first()
  .waitFor();
await axe(page, 'admin');
await page.goto(`${base}/studio`, { waitUntil: 'domcontentloaded' });
await page.keyboard.press('Tab');
const focused = await page.evaluate(() => document.activeElement?.textContent || '');
if (!String(focused).includes('Bỏ qua'))
  throw new Error(`skip link not first tab stop: ${focused}`);
await browser.close();

const engines = [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
];
for (const [name, engine] of engines) {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    const launched = await engine.launch({ headless: true });
    const flow = await launched.newPage({ viewport });
    await flow.goto(`${base}/join`, { waitUntil: 'domcontentloaded' });
    await flow.locator('input[name=code]').fill(room.joinCode);
    await flow.locator('input[name=alias]').fill(`Hoc ${name}`);
    await flow.locator('[role=radio]:not([disabled])').first().click();
    await flow.getByRole('button', { name: 'Vào phòng' }).click();
    await flow.waitForURL(`**/play/${room.sessionId}`);
    await flow.getByRole('heading', { name: /Câu|Sảnh/ }).waitFor();
    await flow.goto(`${base}/login`);
    await flow.getByLabel('Email').fill(email);
    await flow.getByLabel('Mật khẩu').fill(password);
    await flow.getByRole('button', { name: 'Đăng nhập' }).click();
    await flow.waitForURL('**/studio');
    await flow.getByText('Trường Tiểu học Demo').waitFor();
    await flow.goto(`${base}/studio/reports/${room.sessionId}`);
    await flow.getByRole('heading', { name: /Bằng chứng học tập|Learning evidence/ }).waitFor();
    await launched.close();
    console.log(`flow ok ${name} ${viewport.width}x${viewport.height}`);
  }
}

async function visit(page, path, useCookie = true) {
  if (!useCookie) await page.context().clearCookies();
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  return page;
}

function cookieValue(cookie) {
  return cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('ep_session='))
    .slice('ep_session='.length);
}

console.log('a11y ok');
