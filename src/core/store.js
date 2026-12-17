import { APP_REGISTRY, DEFAULT_DOCK, DEFAULT_DESKTOP } from "./registry.js";

const STATE_KEY = "jiuwo_v3_state";
const DB_NAME = "jiuwo_v3_store";
const DB_VERSION = 1;

const initialState = () => ({
  version: 3,
  desktop: structuredClone(DEFAULT_DESKTOP),
  installedApps: APP_REGISTRY.filter(a => a.defaultInstalled).map(a => a.id),
  dock: [...DEFAULT_DOCK],
  customApps: {},
  iconSettings: { size: 38, labelSize: 9, radius: 13, gridColumns: 4 },
  settings: {
    theme: "lavender", wallpaperId: null, wallpaper: null,
    reduceMotion: false, language: "zh-CN", apiProfiles: [], modelRouting: {},
    privacyLock: { enabled: false, pinHash: "" }, notifications: { enabled: true, quietHours: null },
    cloudSync: { enabled: false, lastBackupAt: null, conflictPolicy: "ask" }
  },
  roles: [], personas: [], worlds: [], lorebooks: [], memories: [], sessions: [], groups: [], stories: [],
  messages: [], posts: [], contacts: [], circles: [], notifications: [], gallery: [], musicLibrary: [],
  callLogs: [], notes: [], files: [], bookmarks: [], calendarEvents: [],
  alarms: [], ui: { activeRoleId:null, activeSessionId:null, activeNoteId:null, currentApp:"home" }, wallet: { balance: 0, ledger: [] }, market: { cart: {}, orders: [] },
  games: { saves: {}, history: [] }, themes: [], migration: { completed: false, sources: [] }
});

let dbPromise;
function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("assets")) db.createObjectStore("assets", { keyPath: "id" });
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files", { keyPath: "id" });
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv", { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("本地数据库无法打开"));
  });
  return dbPromise;
}
function requestResult(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("本地数据库操作失败"));
  });
}
async function getAllFrom(storeName) {
  const db = await openDB();
  const tx = db.transaction(storeName, "readonly");
  return requestResult(tx.objectStore(storeName).getAll());
}
async function putIn(storeName, value) {
  const db = await openDB();
  const tx = db.transaction(storeName, "readwrite");
  tx.objectStore(storeName).put(value);
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error("写入失败"));
    tx.onabort = () => reject(tx.error || new Error("写入已取消"));
  });
}
async function deleteFrom(storeName, key) {
  const db = await openDB();
  const tx = db.transaction(storeName, "readwrite");
  tx.objectStore(storeName).delete(key);
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error("删除失败"));
  });
}
function safeParse(raw) {
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function uid() {
  return globalThis.crypto?.randomUUID?.() || "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function mergeState(base, incoming) {
  const next = { ...base, ...incoming, version: 3 };
  for (const key of ["desktop","settings","iconSettings","wallet","market","games","migration","ui"]) {
    if (incoming[key] && typeof incoming[key] === "object") next[key] = { ...base[key], ...incoming[key] };
  }
  for (const key of ["roles","personas","worlds","lorebooks","memories","sessions","groups","messages","posts","contacts","circles","notifications","callLogs","notes","files","bookmarks","calendarEvents","alarms","themes","gallery","musicLibrary","stories"]) {
    if (!Array.isArray(incoming[key])) next[key] = base[key];
  }
  return next;
}
function normalizeRole(role) {
  const id = role.id || uid();
  return {
    id, name: role.name || role.char_name || role.character_name || "未命名角色",
    description: role.description || role.personality || role.persona || role.char_persona || "",
    avatarId: role.avatarId || null,
    card: role.card || role.raw || role.card_data || role,
    preferences: Array.isArray(role.preferences) ? role.preferences : [],
    versions: Array.isArray(role.versions) ? role.versions : [],
    worldTreeIds: role.worldTreeIds || [],
    lorebookIds: role.lorebookIds || [],
    memories: Array.isArray(role.memories) ? role.memories : [],
    messages: Array.isArray(role.messages) ? role.messages.map(m => ({ id:m.id || uid(), role:m.role || (m.sender === "我" ? "user" : "assistant"), content:m.content || "", createdAt:m.createdAt || m.at || new Date().toISOString() })) : [],
    createdAt: role.createdAt || new Date().toISOString(),
    updatedAt: role.updatedAt || new Date().toISOString()
  };
}
function legacyToV3(old, source) {
  const state = initialState();
  state.migration.sources.push(source);
  const roles = Array.isArray(old.roles) ? old.roles : [];
  state.roles = roles.map(normalizeRole);
  for (let index = 0; index < roles.length; index++) {
    const sourceRole = roles[index] || {};
    const role = state.roles[index];
    if (role.messages.length) state.sessions.push({
      id: uid(), type: "direct", title: role.name, characterIds: [role.id],
      messages: role.messages, settings: {}, createdAt: role.messages[0]?.createdAt || new Date().toISOString()
    });
    // V1 stored knowledge inside each role. Promote it into the V3 scoped stores.
    const trees = sourceRole.worldTrees || sourceRole.worldTree || sourceRole.world || [];
    for (const tree of (Array.isArray(trees) ? trees : [trees])) {
      if (!tree || typeof tree !== "object") continue;
      state.worlds.push({
        id: tree.id || uid(), characterId: role.id, name: tree.name || "主世界",
        enabled: tree.enabled !== false, nodes: Array.isArray(tree.nodes) ? tree.nodes.map(n => ({
          ...n, id: n.id || uid(), name: n.name || n.title || "未命名节点",
          description: n.description || n.content || "", status: n.status || "confirmed"
        })) : [], edges: Array.isArray(tree.edges) ? tree.edges : []
      });
    }
    const books = sourceRole.lorebooks || sourceRole.lorebook || [];
    for (const book of (Array.isArray(books) ? books : [books])) {
      if (!book || typeof book !== "object") continue;
      state.lorebooks.push({
        ...book, id: book.id || uid(), characterId: role.id,
        title: book.title || book.name || "导入世界书",
        entries: Array.isArray(book.entries) ? book.entries : [],
        enabled: book.enabled !== false, createdAt: book.createdAt || new Date().toISOString()
      });
    }
    const memories = Array.isArray(sourceRole.memories) ? sourceRole.memories : [];
    for (const memory of memories) {
      const item = typeof memory === "string" ? { content: memory } : memory || {};
      if (!item.content && !item.text) continue;
      state.memories.push({
        ...item, id: item.id || uid(), characterId: role.id,
        content: item.content || item.text, type: item.type || "event",
        status: item.status || "confirmed", source: item.source || "旧版角色记忆",
        createdAt: item.createdAt || item.at || new Date().toISOString()
      });
    }
    role.socialPermissions = sourceRole.social ? { ...sourceRole.social } : role.socialPermissions || {};
  }
  // Preserve V2 top-level stores too; role-scoped records remain attached to their owner.
  if (Array.isArray(old.worlds)) state.worlds.push(...old.worlds.filter(Boolean));
  if (Array.isArray(old.lorebooks)) state.lorebooks.push(...old.lorebooks.filter(Boolean));
  if (Array.isArray(old.memories)) state.memories.push(...old.memories.filter(Boolean));
  state.contacts = Array.isArray(old.contacts) ? old.contacts : [];
  state.circles = Array.isArray(old.social?.circles) ? old.social.circles : Array.isArray(old.circles) ? old.circles : [];
  state.stories = Array.isArray(old.stories) ? old.stories : Array.isArray(old.storyProjects) ? old.storyProjects : [];
  state.posts = Array.isArray(old.posts) ? old.posts.map(p => ({
    id: p.id || uid(), author: p.author || (p.ownerType === "user" ? "我" : "角色"),
    authorId: p.authorCharacterId || p.roleId || null, content: p.content || p.text || "",
    media: p.media || [], visibility: p.visibility || "private", likes: p.likes || [],
    comments: p.comments || [], createdAt: p.createdAt || p.at || new Date().toISOString()
  })) : [];
  state.notifications = Array.isArray(old.notifications) ? old.notifications.map(n => ({
    id: n.id || uid(), title: n.title || n.role || "酒窝通知", body: n.body || n.text || "",
    app: n.app || "messages", roleId: n.roleId || null, sessionId: n.sessionId || null,
    createdAt: n.createdAt || n.at || new Date().toISOString(), readAt: n.readAt || null
  })) : [];
  const chats = Array.isArray(old.chats) ? old.chats : [];
  state.sessions = [...state.sessions, ...chats.map(c => ({
    id: c.id || uid(), type: c.type || "direct", title: c.title || "旧会话",
    characterIds: c.roleIds || c.characterIds || [],
    messages: (c.messages || []).map(m => ({ id: m.id || uid(), role: m.role || (m.sender === "我" ? "user" : "assistant"), content: m.content || "", createdAt: m.createdAt || m.at || new Date().toISOString() })),
    settings: c.settings || {}, createdAt: c.createdAt || new Date().toISOString()
  }))];
  state.groups = Array.isArray(old.groups) ? old.groups : [];
  if (old.social) state.settings.social = old.social;
  if (old.settings) state.settings = { ...state.settings, ...old.settings, apiProfiles: [] };
  state.settings.wallpaper = old.wallpaper || state.settings.wallpaper || null;
  state.desktop.legacyPhotoSlots = old.desktopPhotos || old.desktopPhotoWidgets || null;
  const legacyApi = old.settings?.api || old.api || null;
  if (legacyApi && (legacyApi.base || legacyApi.key || legacyApi.model || legacyApi.routing?.private)) {
    state.settings.apiProfiles = [{
      id: uid(), name: "旧版 API 配置", protocol: legacyApi.protocol || "openai",
      baseUrl: legacyApi.base || "", apiKey: legacyApi.key || "",
      model: legacyApi.model || legacyApi.routing?.private || ""
    }];
  }
  return state;
}

async function importLegacyAssets(oldState, oldV2) {
  const imported = [];
  const gallery = oldState?.gallery || oldV2?.gallery || oldV2?.photos || [];
  for (const item of gallery) {
    if (!item || !item.data) continue;
    const id = item.id || uid();
    const blob = dataUrlToBlob(item.data);
    await putIn("assets", { id, kind: "image", name: item.name || "旧相册照片", mime: blob.type || "image/jpeg", size: blob.size, blob, createdAt: item.createdAt || new Date().toISOString() });
    imported.push({ id, name: item.name || "旧相册照片", kind: "image", size: blob.size, createdAt: item.createdAt || new Date().toISOString() });
  }
  for (const dbName of ["jiuwo-media-library", "jiuwo_v2_media"]) {
    const photoRows = await readLegacyStore(dbName, "photos");
    for (const row of photoRows) {
      const blob = row.blob instanceof Blob ? row.blob : (row.data ? dataUrlToBlob(row.data) : null);
      if (!blob) continue;
      const id = String(row.id || uid());
      if (await hasAsset(id)) continue;
      await putIn("assets", { id, kind:"image", name:row.name || "旧相册照片", mime:blob.type || "image/jpeg", size:blob.size, blob, createdAt:row.createdAt || new Date().toISOString() });
      imported.push({ id, name:row.name || "旧相册照片", kind:"image", size:blob.size, createdAt:row.createdAt || new Date().toISOString() });
    }
    const rows = await readLegacyStore(dbName, "music");
    for (const row of rows) {
      const blob = row.file || row.blob;
      if (!(blob instanceof Blob)) continue;
      const id = String(row.id || uid());
      if (await hasAsset(id)) continue;
      await putIn("assets", { id, kind: "audio", name: row.name || "旧音乐", mime: blob.type || "audio/mpeg", size: blob.size, blob, createdAt: row.createdAt || new Date().toISOString() });
      imported.push({ id, name: row.name || "旧音乐", kind: "audio", size: blob.size });
    }
  }
  return imported;
}
async function readLegacyStore(name, storeName) {
  try {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(name);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onupgradeneeded = () => { req.transaction.abort(); reject(new Error("not found")); };
    });
    if (!db.objectStoreNames.contains(storeName)) return [];
    const rows = await requestResult(db.transaction(storeName,"readonly").objectStore(storeName).getAll());
    db.close();
    return rows || [];
  } catch { return []; }
}
async function hasAsset(id) {
  const db = await openDB();
  const value = await requestResult(db.transaction("assets","readonly").objectStore("assets").get(id));
  return !!value;
}
function dataUrlToBlob(dataUrl) {
  const [header, body] = dataUrl.split(",");
  const mime = (header.match(/data:([^;]+)/) || [])[1] || "application/octet-stream";
  const raw = atob(body || "");
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("文件转换失败"));
    reader.readAsDataURL(blob);
  });
}

export async function loadState() {
  let state = safeParse(localStorage.getItem(STATE_KEY));
  if (state) return mergeState(initialState(), state);

  const v2 = safeParse(localStorage.getItem("jiuwo_v2_data"));
  const v1 = safeParse(localStorage.getItem("jiuwo_os_v1"));
  const old = v2 || v1;
  if (!old) return initialState();

  state = legacyToV3(old, v2 ? "jiuwo_v2_data" : "jiuwo_os_v1");
  if (v1 && v2) state = legacyToV3({ ...v1, ...v2 }, "jiuwo_v1+v2");
  const assets = await importLegacyAssets(v1 || old, v2);
  state.gallery = assets.filter(a => a.kind === "image");
  state.musicLibrary = assets.filter(a => a.kind === "audio");
  const legacySlots = old.desktopPhotos || old.desktopPhotoWidgets || {};
  ["one","two","three"].forEach((slot,i) => {
    const oldId = legacySlots[slot];
    const page = state.desktop.pages[i];
    const widget = page?.items.find(x => x.type === "widget" && x.widget === "photo");
    if (!widget || !oldId) return;
    const photo = state.gallery.find(x => x.id === oldId);
    if (photo) widget.assetId = oldId;
  });
  const legacyNote = old.noteText || old.notesText || localStorage.getItem("jiuwo_note_v2") || localStorage.getItem("jiuwo_notes");
  if (legacyNote && typeof legacyNote === "string") state.notes.push({ id:uid(), title:"旧版备忘录", content:legacyNote, updatedAt:new Date().toISOString() });
  const walletBalance = Number(localStorage.getItem("jiuwo_wallet_balance") || 0);
  state.wallet.balance = Number.isFinite(walletBalance) ? walletBalance : 0;
  state.wallet.ledger = safeParse(localStorage.getItem("jiuwo_wallet_ledger")) || [];
  state.market.cart = safeParse(localStorage.getItem("jiuwo_market_cart")) || {};
  state.market.orders = safeParse(localStorage.getItem("jiuwo_market_orders")) || [];
  const installed = safeParse(localStorage.getItem("jiuwo_installed_apps"));
  if (Array.isArray(installed)) {
    const ids = installed.map(id => ({chat:"messages",world:"worldtree",lore:"lorebook",apps:"appstore",api:"api"}[id] || id));
    state.installedApps = [...new Set([...state.installedApps, ...ids])];
  }
  const gameSave = safeParse(localStorage.getItem("jiuwo_game_state"));
  if (gameSave) state.games.legacy = gameSave;
  state.migration.completed = true;
  await saveState(state);
  return state;
}

export async function saveState(state) {
  state.version = 3;
  state.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    throw new Error("本机空间不足，数据没有保存成功：" + error.message);
  }
}

export async function addAsset(file, kind) {
  const id = uid();
  let blob = file;
  if (kind === "image" && file.type.startsWith("image/")) blob = await compressImage(file);
  const asset = { id, kind, name: file.name || (kind === "image" ? "照片" : "文件"), mime: blob.type || file.type || "application/octet-stream", size: blob.size, blob, createdAt: new Date().toISOString() };
  await putIn("assets", asset);
  return { id, kind, name: asset.name, mime: asset.mime, size: asset.size, createdAt: asset.createdAt };
}
async function compressImage(file) {
  if (!("createImageBitmap" in window)) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .88)) || file;
}
export async function getAsset(id) {
  if (!id) return null;
  const db = await openDB();
  return requestResult(db.transaction("assets","readonly").objectStore("assets").get(id));
}
export async function listAssets(kind = null) {
  const all = await getAllFrom("assets");
  return kind ? all.filter(a => a.kind === kind).map(({blob,...m}) => m) : all.map(({blob,...m}) => m);
}
export async function assetUrl(id) {
  const asset = await getAsset(id);
  return asset?.blob ? URL.createObjectURL(asset.blob) : null;
}
export async function removeAsset(id) { await deleteFrom("assets", id); }
export async function exportFullBackup(state) {
  const assets = await getAllFrom("assets");
  const packedAssets = [];
  for (const a of assets) packedAssets.push({ id:a.id, kind:a.kind, name:a.name, mime:a.mime, size:a.size, createdAt:a.createdAt, data:await blobToDataUrl(a.blob) });
  const copy = structuredClone(state);
  copy.settings.apiProfiles = (copy.settings.apiProfiles || []).map(p => ({ ...p, apiKey:"", secret:"", token:"" }));
  return { format:"JIUWO_FULL_BACKUP", version:3, createdAt:new Date().toISOString(), state:copy, assets:packedAssets };
}
export async function restoreFullBackup(pack) {
  if (!pack || pack.format !== "JIUWO_FULL_BACKUP" || pack.version !== 3 || !pack.state || !Array.isArray(pack.assets)) throw new Error("这不是有效的 JIUWO V3 完整备份文件。");
  const next = mergeState(initialState(), pack.state);
  for (const a of pack.assets) {
    if (!a.id || !a.data) throw new Error("备份媒体记录不完整，已停止恢复。");
    const blob = dataUrlToBlob(a.data);
    await putIn("assets", { id:a.id, kind:a.kind, name:a.name, mime:a.mime, size:blob.size, createdAt:a.createdAt, blob });
  }
  await saveState(next);
  return next;
}
export async function downloadBackup(state) {
  const pack = await exportFullBackup(state);
  const blob = new Blob([JSON.stringify(pack)], { type:"application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "jiuwo-full-backup-v3.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export { uid, initialState, STATE_KEY };
