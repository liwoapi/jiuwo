const SUPABASE_URL = 'https://ttrmgmlpzirozvoefqjs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_EOXYVVAfTtR_jUml-9xWWQ_X3O7rAYR';
const SESSION_KEY = 'jiuwo-auth-session';
const VAULT_URL = SUPABASE_URL + '/functions/v1/model-key-vault';

function readSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    return value?.access_token && value?.refresh_token ? value : null;
  } catch {
    return null;
  }
}

function writeSession(session) {
  const value = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at || Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600),
    user: session.user || null
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
  return value;
}

export function getApiSession() {
  return readSession();
}

export function clearApiSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

async function parseResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.detail ? '：' + String(payload.detail) : '';
    const status = payload.status ? '（HTTP ' + payload.status + '）' : '';
    const message = (payload.msg || payload.message || payload.error_description || payload.error || '请求失败，请稍后重试。') + status + detail;
    throw new Error(String(message).slice(0, 240));
  }
  return payload;
}

export async function sendApiLoginLink(email) {
  const target = location.origin + location.pathname;
  const url = SUPABASE_URL + '/auth/v1/otp?redirect_to=' + encodeURIComponent(target);
  const response = await fetch(url, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), create_user: true })
  });
  await parseResponse(response);
}

export async function completeApiLoginFromUrl() {
  const url = new URL(location.href);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') || 'magiclink';
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  let session = null;
  if (tokenHash) {
    const response = await fetch(SUPABASE_URL + '/auth/v1/verify', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token_hash: tokenHash, type })
    });
    session = await parseResponse(response);
    url.searchParams.delete('token_hash');
    url.searchParams.delete('type');
  } else if (hash.get('access_token') && hash.get('refresh_token')) {
    session = {
      access_token: hash.get('access_token'),
      refresh_token: hash.get('refresh_token'),
      expires_in: Number(hash.get('expires_in') || 3600),
      token_type: hash.get('token_type') || 'bearer'
    };
  } else {
    return false;
  }
  if (!session.access_token || !session.refresh_token) throw new Error('登录链接已失效，请重新发送。');
  writeSession(session);
  url.hash = '';
  history.replaceState({}, '', url.pathname + url.search);
  return true;
}

async function accessToken() {
  let session = readSession();
  if (!session) throw new Error('请先登录酒窝账号。');
  if (Number(session.expires_at) - Math.floor(Date.now() / 1000) < 90) {
    const response = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    const refreshed = await parseResponse(response);
    session = writeSession(refreshed);
  }
  return session.access_token;
}

export async function callModelVault(payload, options = {}) {
  const token = await accessToken();
  const response = await fetch(VAULT_URL, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
    signal: options.signal
  });
  return parseResponse(response);
}

export async function listSecureApiProfiles() {
  return callModelVault({ action: 'list' });
}

export async function saveSecureApiProfile(profile) {
  return callModelVault({ action: 'save', profile_id: 'default', ...profile });
}

export async function deleteSecureApiProfile() {
  return callModelVault({ action: 'delete', profile_id: 'default' });
}

export async function discoverSecureApiModels() {
  return callModelVault({ action: 'models', profile_id: 'default' });
}

export async function proxyModelRequest({ model, body, stream = false, signal, profileId = 'default' }) {
  return callModelVault({
    action: 'proxy',
    profile_id: profileId,
    model,
    stream,
    body
  }, { signal });
}

export async function openModelStream({ model, body, signal, profileId = 'default' }) {
  const token = await accessToken();
  const response = await fetch(VAULT_URL, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      action: 'proxy',
      profile_id: profileId,
      model,
      stream: true,
      body
    }),
    cache: 'no-store',
    signal
  });
  if (!response.ok) return parseResponse(response);
  if (!response.body) throw new Error('当前浏览器不支持读取流式响应。');
  return response.body;
}
