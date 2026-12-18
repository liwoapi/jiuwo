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


async function renderApiCenter() {
  appTitle.textContent = 'API 中心';
  appKicker.textContent = 'SECURE MODEL VAULT';
  let localConfig = {};
  try { localConfig = JSON.parse(localStorage.getItem('jiuwo-api-config') || '{}'); } catch {}
  const providers = [
    { id: 'openai-compatible', label: 'OpenAI 兼容接口', endpoint: 'https://api.openai.com/v1' },
    { id: 'openrouter', label: 'OpenRouter', endpoint: 'https://openrouter.ai/api/v1' },
    { id: 'anthropic', label: 'Anthropic', endpoint: 'https://api.anthropic.com' },
    { id: 'gemini', label: 'Google Gemini', endpoint: 'https://generativelanguage.googleapis.com' },
    { id: 'custom-openai-compatible', label: '自定义兼容中转站', endpoint: '' }
  ];
  appContent.innerHTML = `
    <div class="api-intro">
      <span class="settings-symbol">⌁</span>
      <div><h3>安全连接你的模型服务</h3><p>密钥由 Supabase Vault 加密保存，请先登录酒窝账号。</p></div>
    </div>
    <section class="api-card api-auth-card">
      <div class="api-auth-heading"><b>酒窝账号</b><span id="api-auth-state">检查登录状态…</span></div>
      <label class="api-label" for="api-auth-email">邮箱</label>
      <input class="api-control" id="api-auth-email" type="email" autocomplete="email" placeholder="输入用于酒窝账号的邮箱" />
      <button class="api-secondary api-full-button" id="api-send-login" type="button">发送安全登录链接</button>
      <button class="api-text-button" id="api-sign-out" type="button" hidden>退出登录</button>
      <p class="api-status" id="api-auth-status" role="status">登录链接将发送到你的邮箱，不需要在酒窝输入邮箱密码。</p>
    </section>
    <section class="api-card" id="api-profile-card">
      <label class="api-label" for="api-provider">服务类型</label>
      <select class="api-control" id="api-provider">
        ${providers.map(item => `<option value="${item.id}">${item.label}</option>`).join('')}
      </select>
      <label class="api-label" for="api-endpoint">API 地址 / Base URL</label>
      <input class="api-control" id="api-endpoint" type="url" autocomplete="url" placeholder="https://你的中转站/v1" value="${escapeAttribute(localConfig.endpoint || providers[0].endpoint)}" />
      <label class="api-label" for="api-key">API Key</label>
      <div class="api-key-row">
        <input class="api-control" id="api-key" type="password" autocomplete="new-password" placeholder="仅首次保存或更换时填写" />
        <button class="api-visibility" id="toggle-api-key" type="button">显示</button>
      </div>
      <label class="api-label" for="api-model">默认模型</label>
      <input class="api-control" id="api-model" list="api-model-options" placeholder="例如 gpt-4o-mini" value="${escapeAttribute(localConfig.model || '')}" />
      <datalist id="api-model-options"></datalist>
      <div class="api-actions">
        <button class="api-secondary" id="discover-api-models" type="button">安全读取模型列表</button>
        <button class="api-primary" id="save-api-config" type="button">加密保存密钥</button>
      </div>
      <button class="api-text-button" id="delete-api-config" type="button">删除已保存的密钥</button>
      <p class="api-status" id="api-status" role="status">登录后可保存密钥并通过服务端读取模型。</p>
    </section>
    <section class="api-card api-test-card">
      <div class="api-auth-heading"><b>模型连通性测试</b><span>TEXT GENERATION</span></div>
      <label class="api-label" for="api-test-prompt">测试内容</label>
      <textarea class="api-control" id="api-test-prompt" rows="3" placeholder="给模型发送一条简短测试消息">请用一句话介绍你自己。</textarea>
      <button class="api-primary api-full-button" id="api-test-run" type="button">发送测试请求</button>
      <pre class="api-test-output" id="api-test-output" aria-live="polite">测试结果会显示在这里。</pre>
    </section>
    <div class="api-security-note">
      <b>密钥保护方式</b>
      <p>API Key 只在保存时通过 HTTPS 发送到受登录保护的 Edge Function，并写入 Supabase Vault 加密保险库。浏览器不保存 API Key；数据库表启用 RLS 且没有客户端直读策略。模型列表请求由服务端代发，密钥不会返回浏览器。</p>
    </div>
    <div class="api-next-note">当前阶段先完成凭据安全保存与模型发现；聊天生成、流式输出和多模型任务路由仍需后续接入。</div>`;
  const authState = $('#api-auth-state');
  const authStatus = $('#api-auth-status');
  const emailInput = $('#api-auth-email');
  const sendLogin = $('#api-send-login');
  const signOut = $('#api-sign-out');
  const profileCard = $('#api-profile-card');
  const providerInput = $('#api-provider');
  const endpointInput = $('#api-endpoint');
  const keyInput = $('#api-key');
  const modelInput = $('#api-model');
  const status = $('#api-status');
  const discoverButton = $('#discover-api-models');
  const saveButton = $('#save-api-config');
  const deleteButton = $('#delete-api-config');
  let signedIn = false;

  const setStatus = (message, state = '') => {
    status.textContent = message;
    status.dataset.state = state;
  };
  const setAuthState = (message) => { authState.textContent = message; };

  try {
    const { completeApiLoginFromUrl, getApiSession, clearApiSession, sendApiLoginLink,
      listSecureApiProfiles, saveSecureApiProfile, deleteSecureApiProfile, discoverSecureApiModels } =
      await import('./api-vault.js');
    const { generateText } = await import('./model-runtime.js');
    try {
      if (await completeApiLoginFromUrl()) authStatus.textContent = '邮箱验证成功，已安全登录。';
    } catch (error) {
      authStatus.textContent = error.message || '登录链接验证失败，请重新发送。';
    }
    const session = getApiSession();
    signedIn = !!session;
    setAuthState(signedIn ? '已登录' : '未登录');
    signOut.hidden = !signedIn;
    profileCard.classList.toggle('api-locked', !signedIn);
    sendLogin.addEventListener('click', async () => {
      const email = emailInput.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        authStatus.textContent = '请填写有效的邮箱地址。';
        return;
      }
      sendLogin.disabled = true;
      sendLogin.textContent = '正在发送…';
      try {
        await sendApiLoginLink(email);
        authStatus.textContent = '登录链接已发送，请到邮箱打开链接后返回酒窝。';
      } catch (error) {
        authStatus.textContent = error.message || '发送失败，请检查邮箱或账号服务设置。';
      } finally {
        sendLogin.disabled = false;
        sendLogin.textContent = '发送安全登录链接';
      }
    });
    signOut.addEventListener('click', () => {
      clearApiSession();
      signedIn = false;
      setAuthState('未登录');
      signOut.hidden = true;
      profileCard.classList.add('api-locked');
      setStatus('已退出登录。重新登录后才能管理加密密钥。');
      authStatus.textContent = '本设备的登录会话已清除。';
    });

    if (signedIn) {
      try {
        const result = await listSecureApiProfiles();
        const profile = result.profiles?.find(item => item.profile_id === 'default');
        if (profile) {
          providerInput.value = profile.provider;
          endpointInput.value = profile.endpoint;
          modelInput.value = profile.model;
          localStorage.setItem('jiuwo-api-config', JSON.stringify({
            provider: profile.provider, endpoint: profile.endpoint, model: profile.model
          }));
          setStatus('已载入服务端保存的模型配置。密钥不会被读取到浏览器。', 'success');
        }
      } catch (error) {
        setStatus(error.message || '读取服务端配置失败。', 'error');
      }
    }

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
    saveButton.addEventListener('click', async () => {
      if (!signedIn) return setStatus('请先登录酒窝账号。', 'error');
      const profile = {
        provider: providerInput.value,
        endpoint: endpointInput.value.trim(),
        model: modelInput.value.trim(),
        api_key: keyInput.value.trim()
      };
      if (!profile.endpoint || !profile.model || profile.api_key.length < 8) {
        setStatus('请填写 API 地址、默认模型和有效的 API Key。', 'error');
        return;
      }
      saveButton.disabled = true;
      saveButton.textContent = '正在加密保存…';
      try {
        await saveSecureApiProfile(profile);
        keyInput.value = '';
        localStorage.setItem('jiuwo-api-config', JSON.stringify({
          provider: profile.provider, endpoint: profile.endpoint, model: profile.model
        }));
        setStatus('密钥已保存到 Supabase Vault。浏览器输入框已清空。', 'success');
      } catch (error) {
        setStatus(error.message || '加密保存失败，请检查登录状态。', 'error');
      } finally {
        saveButton.disabled = false;
        saveButton.textContent = '加密保存密钥';
      }
    });
    discoverButton.addEventListener('click', async () => {
      if (!signedIn) return setStatus('请先登录酒窝账号。', 'error');
      discoverButton.disabled = true;
      discoverButton.textContent = '正在安全读取…';
      setStatus('正在由服务端请求供应商模型列表。', 'loading');
      try {
        const result = await discoverSecureApiModels();
        const models = result.models || [];
        const list = $('#api-model-options');
        list.replaceChildren(...models.map(item => {
          const option = document.createElement('option');
          option.value = item.id;
          return option;
        }));
        if (!modelInput.value && models.length) modelInput.value = models[0].id;
        setStatus(`服务端连接成功，发现 ${models.length} 个模型。密钥未返回浏览器。`, 'success');
      } catch (error) {
        setStatus(error.message || '模型列表获取失败，请先保存密钥。', 'error');
      } finally {
        discoverButton.disabled = false;
        discoverButton.textContent = '安全读取模型列表';
      }
    });
    $('#api-test-run').addEventListener('click', async () => {
      if (!signedIn) return setStatus('请先登录酒窝账号。', 'error');
      const prompt = $('#api-test-prompt').value.trim();
      const model = modelInput.value.trim();
      const output = $('#api-test-output');
      if (!model || !prompt) {
        output.textContent = '请先填写默认模型和测试内容。';
        return;
      }
      const runButton = $('#api-test-run');
      runButton.disabled = true;
      runButton.textContent = '正在请求模型…';
      output.textContent = '正在通过安全代理发送请求…';
      try {
        const result = await generateText({
          provider: providerInput.value,
          model,
          messages: [{ role: 'user', content: prompt }],
          maxTokens: 512,
          temperature: 0.7
        });
        output.textContent = result.text;
        setStatus('模型请求成功。密钥仍保存在服务端 Vault。', 'success');
      } catch (error) {
        output.textContent = error.message || '模型请求失败。';
        setStatus('模型请求失败，请检查服务商、模型名称和密钥。', 'error');
      } finally {
        runButton.disabled = false;
        runButton.textContent = '发送测试请求';
      }
    });
    deleteButton.addEventListener('click', async () => {
      if (!signedIn) return setStatus('请先登录酒窝账号。', 'error');
      if (!window.confirm('确定删除服务端保存的 API Key 吗？')) return;
      deleteButton.disabled = true;
      try {
        await deleteSecureApiProfile();
        keyInput.value = '';
        setStatus('服务端密钥已删除。', 'success');
      } catch (error) {
        setStatus(error.message || '删除失败。', 'error');
      } finally {
        deleteButton.disabled = false;
      }
    });
  } catch (error) {
    setAuthState('连接不可用');
    authStatus.textContent = error.message || '安全连接模块加载失败。';
    profileCard.classList.add('api-locked');
    setStatus('无法加载安全连接模块。', 'error');
  }
}

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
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
