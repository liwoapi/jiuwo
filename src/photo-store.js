const DB_NAME = 'jiuwo-local-media';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

let databasePromise;

function openDatabase() {
  if (databasePromise) return databasePromise;
  if (!('indexedDB' in globalThis)) {
    return Promise.reject(new Error('当前浏览器不支持本地照片存储。'));
  }
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'slot' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('无法打开本地照片库。'));
    request.onblocked = () => reject(new Error('本地照片库正在被其他页面占用。'));
  });
  return databasePromise;
}

export function validatePhoto(file) {
  if (!file) return { ok: false, reason: '请先选择一张图片。' };
  if (!file.type?.startsWith('image/')) return { ok: false, reason: '只支持图片文件。' };
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, reason: '单张照片不能超过 8 MB。' };
  return { ok: true, reason: '' };
}

export async function savePhoto(slot, file) {
  const validation = validatePhoto(file);
  if (!validation.ok) throw new Error(validation.reason);
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put({
      slot: String(slot), blob: file, name: file.name || '',
      type: file.type, updatedAt: Date.now()
    });
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error || new Error('照片保存失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('照片保存已取消。'));
  });
}

export async function getPhoto(slot) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE_NAME, 'readonly')
      .objectStore(STORE_NAME).get(String(slot));
    request.onsuccess = () => resolve(request.result?.blob || null);
    request.onerror = () => reject(request.error || new Error('照片读取失败。'));
  });
}

export async function deletePhoto(slot) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(String(slot));
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error || new Error('照片删除失败。'));
  });
}
