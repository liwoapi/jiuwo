const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('async function importMediaBatch(');
const end = app.indexOf('\nasync function mediaExportAll', start);
assert.ok(start >= 0 && end > start, 'media batch helper must exist');
const helper = app.slice(start, end);

function createHarness({ failAt = 0, saveResult = true } = {}) {
  let state = { videos: [{ id: 'existing' }] };
  let writes = 0;
  let saveCalls = 0;
  let renders = 0;
  const deleted = [];
  const stored = [];
  const api = new Function(
    'structuredClone', 'state', 'mediaPut', 'save', 'render',
    'localStorage', 'mediaDelete', 'KEY',
    helper + ';return {run:importMediaBatch,getState:()=>state}'
  )(
    structuredClone,
    state,
    async id => {
      writes++;
      if (failAt && writes === failAt) throw new Error('simulated write failure');
    },
    () => { saveCalls++; return saveResult; },
    () => { renders++; },
    { setItem: (key, value) => stored.push({ key, value }) },
    async id => { deleted.push(id); },
    'JIUWO_TEST_KEY'
  );
  return { api, deleted, stored, counts: () => ({ writes, saveCalls, renders }) };
}

function createPhotoHarness({ saveResult = true, failRenderAt = 0 } = {}) {
  let state = { photos: [{ key: 'desktop_0', name: 'old.jpg', media: true }] };
  let renders = 0;
  const oldBlob = { value: 'old' };
  const media = new Map([['photo_desktop_0', oldBlob]]);
  const stored = [];
  const api = new Function(
    'structuredClone', 'state', 'mediaGet', 'mediaPut', 'save', 'render',
    'localStorage', 'KEY', 'mediaDelete',
    app.slice(app.indexOf('async function setPhotoSlot('), app.indexOf('async function importMediaBatch(')) +
      ';return {run:setPhotoSlot,getState:()=>state}'
  )(
    structuredClone,
    state,
    async id => media.get(id) || null,
    async (id, blob) => { media.set(id, blob); },
    () => saveResult,
    () => { renders++; if (renders === failRenderAt) throw new Error('simulated render failure'); },
    { setItem: (key, value) => stored.push({ key, value }) },
    'JIUWO_TEST_KEY',
    async id => { media.delete(id); }
  );
  return { api, media, oldBlob, stored, renders: () => renders };
}

async function testPhotoSlotReplacement() {
  {
    const h = createPhotoHarness({ saveResult: false });
    await assert.rejects(h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' }), /照片未能保存/);
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'old.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0'), h.oldBlob);
    assert.equal(h.stored.length, 1);
  }
  {
    const h = createPhotoHarness({ failRenderAt: 1 });
    await assert.rejects(h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' }), /simulated render failure/);
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'old.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0'), h.oldBlob);
    assert.equal(h.stored.length, 1);
  }
  {
    const h = createPhotoHarness();
    await h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' });
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'new.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0').value, 'new');
  }
}

function testLocalBackupMediaValidation() {
  const start = app.indexOf('function validateBackupMediaEntry(');
  const end = app.indexOf('\n\nfunction esc(', start);
  assert.ok(start >= 0 && end > start, 'local backup media validation helpers must exist');
  const helpers = new Function('atob', 'Blob', 'Uint8Array', app.slice(start, end) + ';return { validateBackupMediaEntry, dataUrlBlob }');
  const api = helpers(atob, Blob, Uint8Array);
  const seen = new Set();
  const valid = { id: 'photo_gallery_1', data: 'data:image/png;base64,aW1n', size: 3, type: 'image/png' };
  api.validateBackupMediaEntry(valid, seen);
  assert.equal(api.dataUrlBlob(valid.data, valid.type).size, 3);
  assert.equal(api.dataUrlBlob(valid.data, valid.type).type, 'image/png');
  assert.throws(() => api.validateBackupMediaEntry({ ...valid, id: 'unknown_1' }, new Set()), /无效媒体记录/);
  assert.throws(() => api.validateBackupMediaEntry({ ...valid, data: 'data:image/png;base64,not valid!' }, new Set()), /无效媒体记录/);
  assert.throws(() => api.validateBackupMediaEntry({ ...valid, type: 'image/png\ntext/html' }, new Set()), /无效媒体记录/);
  assert.throws(() => api.validateBackupMediaEntry(valid, seen), /无效媒体记录/);
  assert.throws(() => {
    const blob = api.dataUrlBlob(valid.data, valid.type);
    if (blob.size !== 4) throw new Error('备份媒体大小与清单不一致：' + valid.id);
  }, /大小与清单不一致/);
}

function testMediaObjectUrlRelease() {
  const at = app.indexOf('function releaseMediaObjectUrls(');
  const end = app.indexOf('\nasync function setPhotoSlot(', at);
  const source = app.slice(at, end);
  assert.ok(at >= 0 && end > at, 'object URL cleanup helper must exist');
  const revoked = [];
  const player = { paused:false, removed:false, loaded:false, pause(){this.paused=true;}, removeAttribute(name){if(name==='src')this.removed=true;}, load(){this.loaded=true;} };
  const photoUrls = { oldPhoto:'blob:photo' }, videoUrls = { oldVideo:'blob:video' };
  const api = new Function('URL','photoUrls','videoUrls','photoRenderToken','galleryRenderToken','videoRenderToken','audioUrl','currentAudio','  {
    const h = createHarness({ failAt: 2 });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /simulated write failure/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 1, 'only the already-written media item is rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after rollback');
  }
  {
    const h = createHarness({ saveResult: false });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /本机存储空间不足/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 3, 'all newly written media items are rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after quota failure');
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id), 3);
    assert.equal(h.api.getState().videos.length, 4);
    assert.deepEqual(h.counts(), { writes: 3, saveCalls: 1, renders: 1 });
    assert.equal(h.deleted.length, 0);
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([], 'videos', id => ({ id }), id => 'video_' + id), 0);
    assert.deepEqual(h.counts(), { writes: 0, saveCalls: 0, renders: 0 });
  }
  await testPhotoSlotReplacement();
  testLocalBackupMediaValidation();
  process.stdout.write('PASS media batch, photo slot, backup validation and object URL cleanup tests\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
,source+';return {run:releaseMediaObjectUrls,get:()=>({photoRenderToken,galleryRenderToken,videoRenderToken,audioUrl,currentAudio})}')(
    { revokeObjectURL:url=>revoked.push(url) }, photoUrls, videoUrls, 2, 4, 6, 'blob:audio', 'song-1', id=>id==='audioPlayer'?player:null
  );
  api.run();
  assert.deepEqual(revoked.sort(), ['blob:audio','blob:photo','blob:video'].sort());
  assert.deepEqual(photoUrls, {});
  assert.deepEqual(videoUrls, {});
  assert.deepEqual(api.get(), {photoRenderToken:3,galleryRenderToken:5,videoRenderToken:7,audioUrl:null,currentAudio:null});
  assert.equal(player.paused,true);
  assert.equal(player.removed,true);
  assert.equal(player.loaded,true);
}

async function main() {
  {
    const h = createHarness({ failAt: 2 });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /simulated write failure/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 1, 'only the already-written media item is rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after rollback');
  }
  {
    const h = createHarness({ saveResult: false });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /本机存储空间不足/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 3, 'all newly written media items are rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after quota failure');
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id), 3);
    assert.equal(h.api.getState().videos.length, 4);
    assert.deepEqual(h.counts(), { writes: 3, saveCalls: 1, renders: 1 });
    assert.equal(h.deleted.length, 0);
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([], 'videos', id => ({ id }), id => 'video_' + id), 0);
    assert.deepEqual(h.counts(), { writes: 0, saveCalls: 0, renders: 0 });
  }
  await testPhotoSlotReplacement();
const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('async function importMediaBatch(');
const end = app.indexOf('\nasync function mediaExportAll', start);
assert.ok(start >= 0 && end > start, 'media batch helper must exist');
const helper = app.slice(start, end);

function createHarness({ failAt = 0, saveResult = true } = {}) {
  let state = { videos: [{ id: 'existing' }] };
  let writes = 0;
  let saveCalls = 0;
  let renders = 0;
  const deleted = [];
  const stored = [];
  const api = new Function(
    'structuredClone', 'state', 'mediaPut', 'save', 'render',
    'localStorage', 'mediaDelete', 'KEY',
    helper + ';return {run:importMediaBatch,getState:()=>state}'
  )(
    structuredClone,
    state,
    async id => {
      writes++;
      if (failAt && writes === failAt) throw new Error('simulated write failure');
    },
    () => { saveCalls++; return saveResult; },
    () => { renders++; },
    { setItem: (key, value) => stored.push({ key, value }) },
    async id => { deleted.push(id); },
    'JIUWO_TEST_KEY'
  );
  return { api, deleted, stored, counts: () => ({ writes, saveCalls, renders }) };
}

function createPhotoHarness({ saveResult = true, failRenderAt = 0 } = {}) {
  let state = { photos: [{ key: 'desktop_0', name: 'old.jpg', media: true }] };
  let renders = 0;
  const oldBlob = { value: 'old' };
  const media = new Map([['photo_desktop_0', oldBlob]]);
  const stored = [];
  const api = new Function(
    'structuredClone', 'state', 'mediaGet', 'mediaPut', 'save', 'render',
    'localStorage', 'KEY', 'mediaDelete',
    app.slice(app.indexOf('async function setPhotoSlot('), app.indexOf('async function importMediaBatch(')) +
      ';return {run:setPhotoSlot,getState:()=>state}'
  )(
    structuredClone,
    state,
    async id => media.get(id) || null,
    async (id, blob) => { media.set(id, blob); },
    () => saveResult,
    () => { renders++; if (renders === failRenderAt) throw new Error('simulated render failure'); },
    { setItem: (key, value) => stored.push({ key, value }) },
    'JIUWO_TEST_KEY',
    async id => { media.delete(id); }
  );
  return { api, media, oldBlob, stored, renders: () => renders };
}

async function testPhotoSlotReplacement() {
  {
    const h = createPhotoHarness({ saveResult: false });
    await assert.rejects(h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' }), /照片未能保存/);
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'old.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0'), h.oldBlob);
    assert.equal(h.stored.length, 1);
  }
  {
    const h = createPhotoHarness({ failRenderAt: 1 });
    await assert.rejects(h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' }), /simulated render failure/);
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'old.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0'), h.oldBlob);
    assert.equal(h.stored.length, 1);
  }
  {
    const h = createPhotoHarness();
    await h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' });
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'new.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0').value, 'new');
  }
}

function testLocalBackupMediaValidation() {
  const start = app.indexOf('function validateBackupMediaEntry(');
  const end = app.indexOf('\n\nfunction esc(', start);
  assert.ok(start >= 0 && end > start, 'local backup media validation helpers must exist');
  const helpers = new Function('atob', 'Blob', 'Uint8Array', app.slice(start, end) + ';return { validateBackupMediaEntry, dataUrlBlob }');
  const api = helpers(atob, Blob, Uint8Array);
  const seen = new Set();
  const valid = { id: 'photo_gallery_1', data: 'data:image/png;base64,aW1n', size: 3, type: 'image/png' };
  api.validateBackupMediaEntry(valid, seen);
  assert.equal(api.dataUrlBlob(valid.data, valid.type).size, 3);
  assert.equal(api.dataUrlBlob(valid.data, valid.type).type, 'image/png');
  assert.throws(() => api.validateBackupMediaEntry({ ...valid, id: 'unknown_1' }, new Set()), /无效媒体记录/);
  assert.throws(() => api.validateBackupMediaEntry({ ...valid, data: 'data:image/png;base64,not valid!' }, new Set()), /无效媒体记录/);
  assert.throws(() => api.validateBackupMediaEntry({ ...valid, type: 'image/png\ntext/html' }, new Set()), /无效媒体记录/);
  assert.throws(() => api.validateBackupMediaEntry(valid, seen), /无效媒体记录/);
  assert.throws(() => {
    const blob = api.dataUrlBlob(valid.data, valid.type);
    if (blob.size !== 4) throw new Error('备份媒体大小与清单不一致：' + valid.id);
  }, /大小与清单不一致/);
}

function testMediaObjectUrlRelease() {
  const at = app.indexOf('function releaseMediaObjectUrls(');
  const end = app.indexOf('\nasync function setPhotoSlot(', at);
  const source = app.slice(at, end);
  assert.ok(at >= 0 && end > at, 'object URL cleanup helper must exist');
  const revoked = [];
  const player = { paused:false, removed:false, loaded:false, pause(){this.paused=true;}, removeAttribute(name){if(name==='src')this.removed=true;}, load(){this.loaded=true;} };
  const photoUrls = { oldPhoto:'blob:photo' }, videoUrls = { oldVideo:'blob:video' };
  const api = new Function('URL','photoUrls','videoUrls','photoRenderToken','galleryRenderToken','videoRenderToken','audioUrl','currentAudio','  {
    const h = createHarness({ failAt: 2 });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /simulated write failure/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 1, 'only the already-written media item is rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after rollback');
  }
  {
    const h = createHarness({ saveResult: false });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /本机存储空间不足/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 3, 'all newly written media items are rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after quota failure');
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id), 3);
    assert.equal(h.api.getState().videos.length, 4);
    assert.deepEqual(h.counts(), { writes: 3, saveCalls: 1, renders: 1 });
    assert.equal(h.deleted.length, 0);
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([], 'videos', id => ({ id }), id => 'video_' + id), 0);
    assert.deepEqual(h.counts(), { writes: 0, saveCalls: 0, renders: 0 });
  }
  await testPhotoSlotReplacement();
  testLocalBackupMediaValidation();
  process.stdout.write('PASS media batch, photo slot and local backup validation tests\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
,source+';return {run:releaseMediaObjectUrls,get:()=>({photoRenderToken,galleryRenderToken,videoRenderToken,audioUrl,currentAudio})}')(
    { revokeObjectURL:url=>revoked.push(url) }, photoUrls, videoUrls, 2, 4, 6, 'blob:audio', 'song-1', id=>id==='audioPlayer'?player:null
  );
  api.run();
  assert.deepEqual(revoked.sort(), ['blob:audio','blob:photo','blob:video'].sort());
  assert.deepEqual(photoUrls, {});
  assert.deepEqual(videoUrls, {});
  assert.deepEqual(api.get(), {photoRenderToken:3,galleryRenderToken:5,videoRenderToken:7,audioUrl:null,currentAudio:null});
  assert.equal(player.paused,true);
  assert.equal(player.removed,true);
  assert.equal(player.loaded,true);
}

async function main() {
  {
    const h = createHarness({ failAt: 2 });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /simulated write failure/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 1, 'only the already-written media item is rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after rollback');
  }
  {
    const h = createHarness({ saveResult: false });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /本机存储空间不足/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 3, 'all newly written media items are rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after quota failure');
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id), 3);
    assert.equal(h.api.getState().videos.length, 4);
    assert.deepEqual(h.counts(), { writes: 3, saveCalls: 1, renders: 1 });
    assert.equal(h.deleted.length, 0);
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([], 'videos', id => ({ id }), id => 'video_' + id), 0);
    assert.deepEqual(h.counts(), { writes: 0, saveCalls: 0, renders: 0 });
  }
  await testPhotoSlotReplacement();
  testLocalBackupMediaValidation();
  testMediaObjectUrlRelease();
  process.stdout.write('PASS media batch, photo slot and local backup validation tests\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
