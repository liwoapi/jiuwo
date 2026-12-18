import { savePhoto, getPhoto, validatePhoto } from './photo-store.js';
import { DEFAULT_APP_ORDER, normalizeAppOrder, moveApp, splitAppPages } from './desktop-layout.js';
const apps = {
  messages: ['聊天', 'MESSAGES', '聊天空间正在准备中', '这里将成为你和角色交流的地方。'],
  contacts: ['联系人', 'CONTACTS', '联系人簿正在准备中', '角色档案、关系与授权会在这里逐步接入。'],
  gallery: ['相册', 'GALLERY', '留住每一个瞬间', '相册框架已就位，照片管理功能将在后续阶段接入。'],
  music: ['音乐', 'MUSIC', '让喜欢的旋律常驻', '音乐播放与歌单导入将在后续阶段接入。'],
  wallet: ['钱包', 'WALLET', '你的随身小钱包', '余额、账单与转账功能将在后续阶段接入。'],
  store: ['小商店', 'MINI STORE', '挑选一点喜欢的', '虚拟商品与应用扩展将在后续阶段接入。'],
  games: ['游戏', 'GAME CENTER', '休闲时间也有好玩的', '游戏中心将在基础系统稳定后接入。'],
  phone: ['电话', 'PHONE', '电话簿与通话', '电话功能将在后续阶段接入。'],
  notes: ['便签', 'NOTES', '把灵感随手记下', '便签功能将在后续阶段接入。'],
  calendar: ['日历', 'CALENDAR', '安排你的每一天', '日历功能将在后续阶段接入。']
};

const $ = (selector, root = document) => root.querySelector(selector);
const appScreen = $('#app-screen');
const homeScreen = $('#home-screen');
const appTitle = $('#app-title');
const appKicker = $('#app-kicker');
const appContent = $('#app-content');
const clock = $('#clock');
let activePage = 0;
let touchStartX = 0;
let currentApp = null;

function updateClock() {
  const now = new Date();
  clock.textContent = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  $('#today-label').textContent = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }) + ' · 今天也要自在一点';
}
updateClock();
const photoSlots = [...document.querySelectorAll('[data-photo-slot]')];
const photoInputs = [...document.querySelectorAll('[data-photo-input]')];
const photoStatus = $('#photo-status');
const photoObjectUrls = new Map();

function showPhoto(slot, blob) {
  const previous = photoObjectUrls.get(slot);
  if (previous) URL.revokeObjectURL(previous);
  const url = URL.createObjectURL(blob);
  photoObjectUrls.set(slot, url);
  const button = photoSlots.find(item => item.dataset.photoSlot === String(slot));
  if (!button) return;
  button.style.backgroundImage = `url("${url}")`;
  button.classList.add('has-photo');
  button.setAttribute('aria-label', `更换第${Number(slot) + 1}张照片`);
}

photoSlots.forEach(button => button.addEventListener('click', () => {
  const input = photoInputs.find(item => item.dataset.photoInput === button.dataset.photoSlot);
  input?.click();
}));

photoInputs.forEach(input => input.addEventListener('change', async () => {
  const file = input.files?.[0];
  const slot = input.dataset.photoInput;
  if (!file) return;
  const validation = validatePhoto(file);
  if (!validation.ok) {
    photoStatus.textContent = validation.reason;
    input.value = '';
    return;
  }
  try {
    await savePhoto(slot, file);
    showPhoto(slot, file);
    photoStatus.textContent = `第${Number(slot) + 1}张照片已保存到本机。`;
  } catch (error) {
    photoStatus.textContent = '照片保存失败，请检查浏览器的本地存储权限。';
    console.error('Photo storage failed:', error);
  }
  input.value = '';
}));

async function restorePhotos() {
  await Promise.all(photoSlots.map(async button => {
    try {
      const photo = await getPhoto(button.dataset.photoSlot);
      if (photo) showPhoto(button.dataset.photoSlot, photo);
    } catch (error) {
      photoStatus.textContent = '本地照片暂时无法读取。';
      console.error('Photo restore failed:', error);
    }
  }));
}
restorePhotos();

setInterval(updateClock, 30000);

function openApp(key) {
  currentApp = key;
  homeScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  if (key === 'settings') renderSettings();
  else if (key === 'api') renderApiCenter();
  else renderPlaceholder(key);
}

function goHome() {
  currentApp = null;
  appScreen.classList.add('hidden');
  homeScreen.classList.remove('hidden');
}


let apiKeyInMemory = '';
let apiModelsCache = [];

function renderApiCenter() {
  appTitle.textContent = 'API 中心';
  appKicker.textContent = 'MODEL CONNECTION';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('jiuwo-api-config') || '{}'); } catch {}
  const providers = [
    { id: 'openai-compatible', label: 'OpenAI 兼容接口', endpoint: 'https://api.openai.com/v1' },
    { id: 'openrouter', label: 'OpenRouter', endpoint: 'https://openrouter.ai/api/v1' },
    { id: 'custom', label: '自定义中转站', endpoint: '' }
  ];
  const provider = providers.some(item => item.id === saved.provider) ? saved.provider : 'openai-compatible';
  const endpoint = saved.endpoint || providers.find(item => item.id === provider)?.endpoint || '';
  appContent.innerHTML = `
    <div class="api-intro">
      <span class="settings-symbol">⌁</span>
      <div><h3>先连接你的模型服务</h3><p>先配置一个兼容接口，后续再接入角色、聊天与记忆。</p></div>
    </div>
    <section class="api-card">
      <label class="api-label" for="api-provider">服务类型</label>
      <select class="api-control" id="api-provider">
        ${providers.map(item => `<option value="${item.id}" ${item.id === provider ? 'selected' : ''}>${item.label}</option>`).join('')}
      </select>
      <label class="api-label" for="api-endpoint">API 地址 / Base URL</label>
      <input class="api-control" id="api-endpoint" type="url" autocomplete="url" placeholder="https://你的中转站/v1" value="${escapeAttribute(endpoint)}" />
      <label class="api-label" for="api-key">API Key</label>
      <div class="api-key-row">
        <input class="api-control" id="api-key" type="password" autocomplete="off" placeholder="粘贴你的 API Key" />
        <button class="api-visibility" id="toggle-api-key" type="button">显示</button>
      </div>
      <label class="api-label" for="api-model">默认模型</label>
      <input class="api-control" id="api-model" list="api-model-options" placeholder="例如 gpt-4o-mini" value="${escapeAttribute(saved.model || '')}" />
      <datalist id="api-model-options"></datalist>
      <div class="api-actions">
        <button class="api-secondary" id="discover-api-models" type="button">测试连接 / 获取模型</button>
        <button class="api-primary" id="save-api-config" type="button">保存配置</button>
      </div>
      <p class="api-status" id="api-status" role="status">尚未测试连接。填写地址和密钥后可测试。</p>
    </section>
    <div class="api-security-note">
      <b>密钥安全说明</b>
      <p>当前基础阶段只把服务类型、地址和模型名保存在本机；API Key 仅保留在当前页面内存中，刷新页面会清空。尚未接入服务端加密代理前，不会把密钥写入浏览器长期存储或公开构建文件。</p>
    </div>
    <div class="api-next-note">下一步：服务端密钥加密、模型能力识别、按角色与任务分配模型。</div>`;
  const providerInput = $('#api-provider');
  const endpointInput = $('#api-endpoint');
  const keyInput = $('#api-key');
  const modelInput = $('#api-model');
  const status = $('#api-status');
  const discoverButton = $('#discover-api-models');
  const saveButton = $('#save-api-config');

  providerInput.addEventListener('change', () => {
    const next = providers.find(item => item.id === providerInput.value);
    if (next?.endpoint && (!endpointInput.value || providers.some(item => item.endpoint === endpointInput.value))) {
      endpointInput.value = next.endpoint;
    }
  });
  $('#toggle-api-key').addEventListener('click', () => {
    const showing = keyInput.type === 'text';
    keyInput.type = showing ? 'password' : 'text';
    $('#toggle-api-key').textContent = showing ? '显示' : '隐藏';
  });
  discoverButton.addEventListener('click', async () => {
    const key = keyInput.value.trim() || apiKeyInMemory;
    if (!endpointInput.value.trim() || !key) {
      status.textContent = '请先填写 API 地址和 API Key。';
      status.dataset.state = 'error';
      return;
    }
    discoverButton.disabled = true;
    discoverButton.textContent = '正在连接…';
    status.textContent = '正在请求模型列表，请稍候。';
    status.dataset.state = 'loading';
    apiKeyInMemory = key;
    try {
      const models = await discoverModels(endpointInput.value, key);
      apiModelsCache = models;
      const list = $('#api-model-options');
      list.replaceChildren(...models.map(model => {
        const option = document.createElement('option');
        option.value = model;
        return option;
      }));
      if (!modelInput.value && models.length) modelInput.value = models[0];
      status.textContent = `连接成功，发现 ${models.length} 个模型。请选择默认模型并保存。`;
      status.dataset.state = 'success';
    } catch (error) {
      status.textContent = error.message || '连接失败，请检查地址、密钥或中转站跨域设置。';
      status.dataset.state = 'error';
    } finally {
      discoverButton.disabled = false;
      discoverButton.textContent = '测试连接 / 获取模型';
    }
  });
  saveButton.addEventListener('click', () => {
    const config = {
      provider: providerInput.value,
      endpoint: endpointInput.value.trim(),
      model: modelInput.value.trim(),
      updatedAt: new Date().toISOString()
    };
    if (!config.endpoint) {
      status.textContent = '请填写 API 地址后再保存。';
      status.dataset.state = 'error';
      return;
    }
    try {
      localStorage.setItem('jiuwo-api-config', JSON.stringify(config));
      if (keyInput.value.trim()) apiKeyInMemory = keyInput.value.trim();
      status.textContent = '配置已保存到本机。密钥仍只保留在当前页面内存中。';
      status.dataset.state = 'success';
    } catch {
      status.textContent = '保存失败，浏览器可能限制了本地存储。';
      status.dataset.state = 'error';
    }
  });
  if (saved.endpoint) {
    status.textContent = '已载入本机配置。请重新输入 API Key 后测试连接。';
  }
}

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

async function discoverModels(endpoint, apiKey) {
  let base;
  try { base = new URL(endpoint.trim()); } catch {
    throw new Error('API 地址格式不正确，请填写完整的 https:// 地址。');
  }
  if (!['https:', 'http:'].includes(base.protocol) || (base.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(base.hostname))) {
    throw new Error('API 地址必须使用 HTTPS（本机 localhost 调试可使用 HTTP）。');
  }
  const normalized = base.toString().replace(/\/+$/, '');
  const modelsUrl = /\/v1$/i.test(normalized) ? `${normalized}/models` : `${normalized}/v1/models`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(modelsUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
      signal: controller.signal
    });
    if (!response.ok) {
      const message = response.status === 401 || response.status === 403
        ? '鉴权失败：请检查 API Key 与服务权限。'
        : response.status === 404
          ? '模型列表接口不存在：请检查 Base URL 是否正确。'
          : `连接失败，服务返回 HTTP ${response.status}。`;
      throw new Error(message);
    }
    const payload = await response.json();
    const rows = Array.isArray(payload.data) ? payload.data : Array.isArray(payload.models) ? payload.models : [];
    return rows.map(item => item.id || item.name).filter(Boolean).sort((a, b) => a.localeCompare(b));
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('连接超时（15 秒），请检查中转站地址。');
    if (error instanceof TypeError) throw new Error('浏览器无法访问该接口，可能是地址错误或中转站未开放跨域（CORS）。');
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function renderPlaceholder(key) {
  const app = apps[key] || ['应用', 'JIUWO APP', '正在准备中', '这个应用稍后就会和你见面。'];
  appTitle.textContent = app[0];
  appKicker.textContent = app[1];
  appContent.innerHTML = `
    <div class="app-placeholder">
      <div class="placeholder-orbit"><span class="placeholder-glyph">${app[0].slice(0,1)}</span></div>
      <span class="eyebrow">A LITTLE SPACE FOR YOU</span>
      <h3>${app[2]}</h3>
      <p>${app[3]}</p>
      <div class="coming-soon">基础框架 · 已建立</div>
    </div>`;
}

function renderSettings() {
  appTitle.textContent = '设置';
  appKicker.textContent = 'SYSTEM PREFERENCES';
  appContent.innerHTML = `
    <div class="settings-intro"><span class="settings-symbol">✳</span><div><h3>把手机调成喜欢的样子</h3><p>外观设置 · 当前为初始主题</p></div></div>
    <section class="settings-group">
      <div class="settings-group-title">外观主题 <small>APPEARANCE</small></div>
      <div class="theme-options">
        <button class="theme-choice selected" data-theme="lavender"><span class="theme-swatch lavender-swatch"></span><b>雾紫初见</b><small>浅香芋紫 · 淡雾粉</small></button>
        <button class="theme-choice" data-theme="peach"><span class="theme-swatch peach-swatch"></span><b>蜜桃奶霜</b><small>柔粉 · 奶油白</small></button>
        <button class="theme-choice" data-theme="blue"><span class="theme-swatch blue-swatch"></span><b>晴空薄雾</b><small>淡蓝 · 云朵白</small></button>
      </div>
    </section>
    <section class="settings-group">
      <div class="settings-group-title">连接与模型 <small>CONNECTION</small></div>
      <button class="setting-row setting-row-button" id="open-api-center" type="button"><span class="setting-leading">⌁</span><span><b>API 中心</b><small>连接中转站、配置模型与测试连接</small></span><span class="setting-arrow">›</span></button>
    </section>
    <section class="settings-group">
      <div class="settings-group-title">系统信息 <small>SYSTEM</small></div>
      <div class="setting-row"><span class="setting-leading">✧</span><span><b>酒窝手机</b><small>基础框架版本</small></span><strong>0.1.0</strong></div>
      <div class="setting-row"><span class="setting-leading">⌘</span><span><b>应用管理</b><small>应用入口与桌面布局</small></span><span class="setting-arrow">›</span></div>
      <div class="setting-row"><span class="setting-leading">▧</span><span><b>数据与存储</b><small>本地数据基础层</small></span><span class="setting-arrow">›</span></div>
    </section>
    <p class="settings-footnote">酒窝 · 慢慢搭建，认真做好每一处。</p>`;
  $('#open-api-center')?.addEventListener('click', () => openApp('api'));
  appContent.querySelectorAll('[data-theme]').forEach(button => button.addEventListener('click', () => {
    document.documentElement.dataset.theme = button.dataset.theme;
    appContent.querySelectorAll('[data-theme]').forEach(item => item.classList.toggle('selected', item === button));
    localStorage.setItem('jiuwo-theme', button.dataset.theme);
  }));
}

document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => openApp(button.dataset.open)));
$('#back-home').addEventListener('click', goHome);

const savedTheme = localStorage.getItem('jiuwo-theme');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;

const pages = $('#app-pages');
const appGrids = [...pages.querySelectorAll('.app-grid')];
const appNodes = new Map([...pages.querySelectorAll('.app-item')].map(node => [node.dataset.open, node]));
let appOrder;
try {
  appOrder = normalizeAppOrder(JSON.parse(localStorage.getItem('jiuwo-app-order') || 'null'));
} catch {
  appOrder = [...DEFAULT_APP_ORDER];
}

function renderAppOrder() {
  const pageItems = splitAppPages(appOrder, 8);
  appGrids.forEach((grid, index) => {
    (pageItems[index] || []).forEach(key => {
      const node = appNodes.get(key);
      if (node) grid.append(node);
    });
  });
  setPage(Math.min(activePage, Math.max(0, pageItems.length - 1)));
}

function saveAppOrder() {
  try { localStorage.setItem('jiuwo-app-order', JSON.stringify(appOrder)); } catch {}
}

renderAppOrder();

let pressTimer = null;
let pressOrigin = null;
let draggingKey = null;
let hoverKey = null;
let suppressSwipe = false;
let suppressClick = false;

function clearPress() {
  if (pressTimer) clearTimeout(pressTimer);
  pressTimer = null;
  pressOrigin = null;
}

function finishDrag() {
  clearPress();
  if (draggingKey && hoverKey && draggingKey !== hoverKey) {
    appOrder = moveApp(appOrder, draggingKey, hoverKey);
    renderAppOrder();
    saveAppOrder();
  }
  pages.querySelectorAll('.app-item').forEach(node => node.classList.remove('is-dragging', 'is-drop-target'));
  if (draggingKey) {
    suppressSwipe = true;
    suppressClick = true;
  }
  draggingKey = null;
  hoverKey = null;
  window.setTimeout(() => { suppressSwipe = false; suppressClick = false; }, 180);
}

document.addEventListener('pointerdown', event => {
  const item = event.target.closest('#app-pages .app-item');
  if (!item || (event.pointerType === 'mouse' && event.button !== 0)) return;
  clearPress();
  pressOrigin = { x: event.clientX, y: event.clientY, key: item.dataset.open };
  pressTimer = window.setTimeout(() => {
    draggingKey = pressOrigin?.key || null;
    if (draggingKey) {
      item.classList.add('is-dragging');
      if (navigator.vibrate) navigator.vibrate(12);
    }
  }, 360);
});

document.addEventListener('pointermove', event => {
  if (!pressOrigin) return;
  const distance = Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y);
  if (!draggingKey && distance > 9) {
    clearPress();
    return;
  }
  if (!draggingKey) return;
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('#app-pages .app-item');
  pages.querySelectorAll('.app-item').forEach(node => node.classList.toggle('is-drop-target', node === target && node.dataset.open !== draggingKey));
  hoverKey = target?.dataset.open || null;
});

document.addEventListener('pointerup', finishDrag);
document.addEventListener('pointercancel', finishDrag);
function setPage(next) {
  activePage = Math.max(0, Math.min(1, next));
  pages.style.transform = `translateX(-${activePage * 100}%)`;
  document.querySelectorAll('.page-indicator span').forEach((dot, index) => dot.classList.toggle('active', index === activePage));
}
pages.addEventListener('touchstart', event => { touchStartX = event.changedTouches[0].clientX; }, { passive: true });
pages.addEventListener('touchend', event => {
  const delta = event.changedTouches[0].clientX - touchStartX;
  if (suppressSwipe) return;
  if (Math.abs(delta) > 42) setPage(activePage + (delta < 0 ? 1 : -1));
}, { passive: true });
pages.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse') touchStartX = event.clientX; });
pages.addEventListener('pointerup', event => {
  if (event.pointerType !== 'mouse' || suppressSwipe) return;
  const delta = event.clientX - touchStartX;
  if (Math.abs(delta) > 65) setPage(activePage + (delta < 0 ? 1 : -1));
});
document.querySelectorAll('.page-indicator span').forEach((dot, index) => dot.addEventListener('click', () => setPage(index)));

document.addEventListener('click', event => {
  if (!suppressClick) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  suppressClick = false;
}, true);

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && currentApp) goHome();
});
