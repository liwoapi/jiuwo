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
  else renderPlaceholder(key);
}

function goHome() {
  currentApp = null;
  appScreen.classList.add('hidden');
  homeScreen.classList.remove('hidden');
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
      <div class="settings-group-title">系统信息 <small>SYSTEM</small></div>
      <div class="setting-row"><span class="setting-leading">✧</span><span><b>酒窝手机</b><small>基础框架版本</small></span><strong>0.1.0</strong></div>
      <div class="setting-row"><span class="setting-leading">⌘</span><span><b>应用管理</b><small>应用入口与桌面布局</small></span><span class="setting-arrow">›</span></div>
      <div class="setting-row"><span class="setting-leading">▧</span><span><b>数据与存储</b><small>本地数据基础层</small></span><span class="setting-arrow">›</span></div>
    </section>
    <p class="settings-footnote">酒窝 · 慢慢搭建，认真做好每一处。</p>`;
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
