const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const safeStart = app.indexOf('function safePhotoSource(');
const safeEnd = app.indexOf('\nasync function fillPhotos()', safeStart);
assert.ok(safeStart >= 0 && safeEnd > safeStart, 'safe photo source helper must exist');
const safePhotoSource = new Function(app.slice(safeStart, safeEnd) + ';return safePhotoSource')();
const start = app.indexOf('function appendMediaErrorCard(');
const end = app.indexOf('\nfunction appButton', start);
assert.ok(start >= 0 && end > start, 'media error card and render functions must exist');
const releaseStart = app.indexOf('function releaseVideoObjectUrls(');
const releaseEnd = app.indexOf('\nfunction cleanupMedia', releaseStart);
assert.ok(releaseStart >= 0 && releaseEnd > releaseStart, 'video URL cleanup helper must exist');
const source = app.slice(releaseStart, releaseEnd) + '\n' + app.slice(start, end);

function node() {
  const value = {
    dataset: {}, children: [], style: {}, className: '', textContent: '',
    isConnected: true, _html: '',
    append(...items) { this.children.push(...items); }
  };
  Object.defineProperty(value, 'innerHTML', {
    get() { return this._html; },
    set(html) { this._html = html; if (html === '') this.children = []; }
  });
  return value;
}

function testPhotoSourceSafety() {
  const start = app.indexOf('function safePhotoSource(');
  const end = app.indexOf('\nasync function fillPhotos()', start);
  assert.ok(start >= 0 && end > start, 'safe photo source helper must exist');
  const safe = new Function(app.slice(start, end) + ';return safePhotoSource')();
  assert.equal(safe('javascript:alert(1)'), '');
  assert.equal(safe('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(safe('data:text/html;base64,PGgxPg=='), '');
  assert.equal(safe('data:image/png;base64,aGVsbG8='), 'data:image/png;base64,aGVsbG8=');
  assert.equal(safe('https://images.example.test/photo.png'), 'https://images.example.test/photo.png');
  assert.equal(safe('https://images.example.test/\\" onerror=alert(1)'), '');
}

async function testPhotoSlotUsesDomProperties() {
  const start = app.indexOf('function safePhotoSource(');
  const end = app.indexOf('\nfunction appendMediaErrorCard', start);
  assert.ok(start >= 0 && end > start, 'safe photo renderer must exist');
  const source = app.slice(start, end);
  const makeSlot = () => ({
    dataset: { photoSlot: 'page_test_0' }, isConnected: true,
    classList: { add() {} }, children: [],
    replaceChildren(...items) { this.children = items; }
  });
  const makeDocument = slot => ({
    querySelectorAll: () => [slot],
    createElement: tag => ({
      tagName: tag, dataset: {}, attributes: {},
      setAttribute(k, v) { this.attributes[k] = v; }
    })
  });
  {
    const slot = makeSlot();
    const render = new Function(
      'document','state','mediaGet','photoRenderToken','photoUrls','URL','toast',
      source + ';return fillPhotos'
    )(makeDocument(slot), { photos: [{ key: 'page_test_0', src: 'javascript:alert(1)' }] },
      async () => null, 0, {}, { revokeObjectURL() {}, createObjectURL() { return 'blob:test'; } }, () => {});
    await render();
    assert.equal(slot.children.length, 0, 'unsafe image source must not enter the DOM');
  }
  {
    const slot = makeSlot();
    const render = new Function(
      'document','state','mediaGet','photoRenderToken','photoUrls','URL','toast',
      source + ';return fillPhotos'
    )(makeDocument(slot), { photos: [{ key: 'page_test_0', src: 'https://images.example.test/photo.png' }] },
      async () => { throw new Error('must not fetch for a valid remote source'); }, 0, {},
      { revokeObjectURL() {}, createObjectURL() { return 'blob:test'; } }, () => {});
    await render();
    assert.equal(slot.children.length, 2);
    assert.equal(slot.children[0].tagName, 'img');
    assert.equal(slot.children[0].src, 'https://images.example.test/photo.png');
    assert.equal(slot.children[1].dataset.removePhoto, 'page_test_0');
    assert.equal(slot.children[1].textContent, '×');
  }
}
async function main() {
  testPhotoSourceSafety();
  await testPhotoSlotUsesDomProperties();
  const gallery = node();
  const videoList = node();
  const state = {
    photos: [{ key: 'album_1', name: 'missing.jpg' }],
    videos: [{ id: 'video_1', name: 'missing.mp4', size: '1 MB', at: 1 }]
  };
  const api = new Function(
    '$', 'state', 'mediaGet', 'galleryView', 'galleryFilter',
    'galleryRenderToken', 'videoRenderToken', 'photoUrls', 'videoUrls',
    'URL', 'document', 'safePhotoSource', source + ';return {renderGallery,renderVideos}'
  )(
    id => id === 'galleryList' ? gallery : id === 'videoList' ? videoList : null,
    state,
    async id => { throw new Error('simulated IndexedDB read failure'); },
    'all', '', 0, 0, {}, {},
    { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
    { createElement: () => node(), querySelectorAll: () => [] },
    safePhotoSource
  );
  await api.renderGallery();
  assert.equal(gallery.children.length, 1, 'gallery must show a recoverable error card');
  assert.equal(gallery.children[0].children[0].textContent, '照片读取失败');
  assert.equal(gallery.children[0].children[2].dataset.deleteGalleryPhoto, 'album_1');
  await api.renderVideos();
  assert.equal(videoList.children.length, 1, 'video list must show a recoverable error card');
  assert.equal(videoList.children[0].children[0].textContent, '视频读取失败');
  assert.equal(videoList.children[0].children[2].dataset.deleteVideo, 'video_1');
  process.stdout.write('PASS gallery/video failures, safe photo sources and DOM-only photo slot rendering\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
