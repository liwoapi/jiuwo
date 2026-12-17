const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('async function importMediaBatch(');
const end = app.indexOf('\nasync function mediaRecords', start);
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
    structuredClone, state,
    async id => { writes++; if (failAt && writes === failAt) throw new Error('simulated write failure'); },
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
    structuredClone, state,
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

function testMediaUpdatedAtMonotonicity() {
  const start = app.indexOf('function nextMediaUpdatedAt(');
  const end = app.indexOf('\nasync function mediaPut(', start);
  assert.ok(start >= 0 && end > start, 'media update timestamp helper must exist');
  const next = new Function(app.slice(start, end) + ';return nextMediaUpdatedAt')();
  assert.equal(next(1000, 999), 1000);
  assert.equal(next(1000, 1000), 1001);
  assert.equal(next(900, 1000), 1001);
  assert.equal(next(1005, 1000), 1005);
}

function testMediaObjectUrlRelease() {
  const at = app.indexOf('function releaseMediaObjectUrls(');
  const end = app.indexOf('\nasync function setPhotoSlot(', at);
  assert.ok(at >= 0 && end > at, 'object URL cleanup helper must exist');
  const source = app.slice(at, end);
  const revoked = [];
  const player = {
    paused: false, removed: false, loaded: false,
    pause() { this.paused = true; },
    removeAttribute(name) { if (name === 'src') this.removed = true; },
    load() { this.loaded = true; }
  };
  const photoUrls = { oldPhoto: 'blob:photo' };
  const videoUrls = { oldVideo: 'blob:video' };
  const api = new Function(
    'URL', 'photoUrls', 'videoUrls', 'photoRenderToken',
    'galleryRenderToken', 'videoRenderToken', 'audioUrl',
    'currentAudio', '$',
    source + ';return {run:releaseMediaObjectUrls,get:()=>({photoRenderToken,galleryRenderToken,videoRenderToken,audioUrl,currentAudio})}'
  )(
    { revokeObjectURL: url => revoked.push(url) },
    photoUrls, videoUrls, 2, 4, 6, 'blob:audio', 'song-1',
    id => id === 'audioPlayer' ? player : null
  );
  api.run();
  assert.deepEqual(revoked.sort(), ['blob:audio', 'blob:photo', 'blob:video'].sort());
  assert.deepEqual(photoUrls, {});
  assert.deepEqual(videoUrls, {});
  assert.deepEqual(api.get(), {
    photoRenderToken: 3, galleryRenderToken: 5, videoRenderToken: 7,
    audioUrl: null, currentAudio: null
  });
  assert.equal(player.paused, true);
  assert.equal(player.removed, true);
  assert.equal(player.loaded, true);
  assert.ok(source.includes('function releaseCurrentAudio()'), 'audio URL release helper must be covered');
  assert.ok(app.includes('if(currentAudio===m.id)releaseCurrentAudio()'), 'deleting the active music track must stop and release it');
}

function testSnapshotMediaRecordNormalization() {
  const start = app.indexOf('function normalizeSnapshot(');
  const end = app.indexOf('function save()', start);
  assert.ok(start >= 0 && end > start, 'snapshot normalizer must exist');
  const keys = ['contacts','cart','orders','products','music','musicQueue','musicFavorites','musicRecent','notes','posts','calls','messages','groups','roles','photos','reminders','events','books','podcastFeeds','videos','recordings','files','gameRooms','workouts','healthLogs','mail','places','browserHistory','browserBookmarks','alarms','notifications'];
  const initial = Object.fromEntries(keys.map(key => [key, []]));
  initial.settings = { desktopPhotoOrder: [0,1,2] };
  initial.wallet = { records: [] };
  initial.desktopPages = [[]];
  initial.installedApps = [];
  const normalize = new Function('structuredClone','initial','APPS',app.slice(start,end)+';return normalizeSnapshot')(structuredClone,initial,[]);
  const snapshot = normalize({
    photos: [null,{key:'slot-a',name:'first'},{key:'slot-a',name:'duplicate'},[],{name:'missing-key'},{key:'slot-b'}],
    videos: [null,{id:'video-a'},{id:'video-a',name:'duplicate'},[],{name:'missing-id'},{id:'video-b'}],
    music: [null,{id:'track-a'},{id:'track-a',name:'duplicate'},[],{id:'track-b'}],
    recordings: [null,{id:'record-a'},{id:'record-a'},[],{id:'record-b'}],
    files: [null,{id:'file-a'},{id:'file-a'},[],{id:'file-b'}]
  });
  assert.deepEqual(snapshot.photos.map(x=>x.key), ['slot-a','slot-b']);
  assert.deepEqual(snapshot.videos.map(x=>x.id), ['video-a','video-b']);
  assert.deepEqual(snapshot.music.map(x=>x.id), ['track-a','track-b']);
  assert.deepEqual(snapshot.recordings.map(x=>x.id), ['record-a','record-b']);
  assert.deepEqual(snapshot.files.map(x=>x.id), ['file-a','file-b']);
}

function testSnapshotNormalization() {
  const start = app.indexOf('function normalizeSnapshot(');
  const end = app.indexOf('function save()', start);
  assert.ok(start >= 0 && end > start, 'snapshot normalization helper must exist');
  const initial = {
    installedApps: ['phone'], desktopPages: [['phone']], settings: {},
    wallet: { balance: 100, records: [] },
    contacts: [], cart: [], orders: [], products: [{id:'p1',name:'P1',price:1,icon:'◇'}], music: [],
    musicQueue: [], musicFavorites: [], musicRecent: [], notes: [], posts: [],
    calls: [], messages: [], groups: [], roles: [], photos: [], reminders: [],
    events: [], books: [], podcastFeeds: [], videos: [], recordings: [],
    files: [], gameRooms: [], workouts: [], healthLogs: [], mail: [],
    places: [], browserHistory: [], browserBookmarks: [], alarms: [], notifications: []
  };
  const normalize = new Function('initial', 'APPS', 'structuredClone',
    app.slice(start, end) + ';return normalizeSnapshot'
  )(initial, [['phone'], ['messages']], structuredClone);
  const result = normalize({
    installedApps: ['phone', null, 'unknown-app', 'phone', 7],
    desktopPages: [[null, 9, 'phone', ['messages'], {}, ['unknown-app']]],
    wallet: { balance: 'not-a-number', records: [null, {}, 'invalid', { title: '有效记录', delta: '2.5', at: '123' }, { title: '无效金额', delta: 'bad' }] },
    orders: [null, {}, { id: 'bad-items', items: 'bad', total: 10 }, { id: 'order-1', items: [null, { id: 'p1', qty: 2 }, { id: 'p2', qty: 0 }], total: '12.5', at: '123', status: '已付款' }],
    cart: [null, 'invalid', { id: 'p1', qty: 2 }, { id: 'missing-product', qty: 1 }, { id: 3, qty: 1 }, { id: 'p2', qty: 0 }],
    music: [null, 'invalid', { id: 'track-1', name: 'Track' }, { name: 'missing-id' }],
    musicQueue: ['track-1', 'missing-track', null, 'track-1'],
    musicFavorites: ['missing-track', 'track-1', 3],
    musicRecent: ['track-1', 'track-1', false],
    photos: [null, { key: 'photo-1' }, []],
    places: ['Boston', '', null, 9],
    messages: [{ items: [null, {}, [], 'bad'] }, null]
  });
  assert.deepEqual(result.installedApps, ['phone']);
  assert.equal(result.desktopPages.length, 3);
  assert.deepEqual(result.desktopPages.map(page => page.filter(item => !String(item).startsWith('photo:'))), [['phone', 'messages'], [], []]);
  assert.deepEqual(result.desktopPages.flat().filter(item => String(item).startsWith('photo:')).sort(), ['photo:desktop_0', 'photo:desktop_1', 'photo:desktop_2', 'photo:desktop_page1_0', 'photo:desktop_page1_1', 'photo:desktop_page1_2', 'photo:desktop_page2_0', 'photo:desktop_page2_1', 'photo:desktop_page2_2'].sort());
  assert.equal(result.wallet.balance, 100);
  assert.deepEqual(result.wallet.records, [{ title: '有效记录', delta: 2.5, at: 123 }]);
  assert.deepEqual(result.orders.map(o => ({ id: o.id, items: o.items, total: o.total, at: o.at, status: o.status })), [{ id: 'order-1', items: [{ id: 'p1', qty: 2 }], total: 12.5, at: 123, status: '已付款' }]);
  assert.deepEqual(result.cart, [{ id: 'p1', qty: 2 }]);
  assert.ok(result.products.some(p => p.id === 'p1'), 'valid catalog products must remain available');
  assert.ok(!result.cart.some(item => item.id === 'missing-product'), 'cart references to missing products must be discarded');
  assert.deepEqual(result.music.map(x => x.id), ['track-1']);
  assert.deepEqual(result.musicQueue, ['track-1']);
  assert.deepEqual(result.musicFavorites, ['track-1']);
  assert.deepEqual(result.musicRecent, ['track-1']);
  assert.deepEqual(result.photos, [{ key: 'photo-1' }]);
  assert.deepEqual(result.places, ['Boston']);
  assert.deepEqual(result.messages[0].items, [{}]);
}

function testVideoObjectUrlRelease() {
  const start = app.indexOf('function releaseVideoObjectUrls()');
  const end = app.indexOf('function cleanupMedia(', start);
  assert.ok(start >= 0 && end > start, 'video object URL cleanup helper must exist');
  const source = app.slice(start, end);
  const revoked = [];
  const player = {
    paused: false, removed: false, loaded: false,
    pause() { this.paused = true; },
    removeAttribute(name) { if (name === 'src') this.removed = true; },
    load() { this.loaded = true; }
  };
  const videoUrls = { videoA: 'blob:video-a', videoB: 'blob:video-b' };
  const release = new Function('document','URL','videoUrls',source+';return releaseVideoObjectUrls')(
    { querySelectorAll: selector => selector === '#videoList video' ? [player] : [] },
    { revokeObjectURL: url => revoked.push(url) },
    videoUrls
  );
  release();
  assert.deepEqual(revoked.sort(), ['blob:video-a','blob:video-b'].sort());
  assert.deepEqual(videoUrls, {});
  assert.equal(player.paused, true);
  assert.equal(player.removed, true);
  assert.equal(player.loaded, true);
}

async function main() {
  {
    const h = createHarness({ failAt: 2 });
    await assert.rejects(h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id), /simulated write failure/);
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 1);
    assert.equal(h.stored.length, 1);
  }
  {
    const h = createHarness({ saveResult: false });
    await assert.rejects(h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id), /本机存储空间不足/);
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 3);
    assert.equal(h.stored.length, 1);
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
  testVideoObjectUrlRelease();
  testSnapshotNormalization();
  testSnapshotMediaRecordNormalization();
  testMediaUpdatedAtMonotonicity();
  process.stdout.write('PASS media batch, photo slot, backup validation and object URL cleanup tests\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
