const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('function appendMediaErrorCard(');
const end = app.indexOf('\nfunction appButton', start);
assert.ok(start >= 0 && end > start, 'media error card and render functions must exist');
const source = app.slice(start, end);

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

async function main() {
  const gallery = node();
  const videoList = node();
  const state = {
    photos: [{ key: 'album_1', name: 'missing.jpg' }],
    videos: [{ id: 'video_1', name: 'missing.mp4', size: '1 MB', at: 1 }]
  };
  const api = new Function(
    '$', 'state', 'mediaGet', 'galleryView', 'galleryFilter',
    'galleryRenderToken', 'videoRenderToken', 'photoUrls', 'videoUrls',
    'URL', 'document', source + ';return {renderGallery,renderVideos}'
  )(
    id => id === 'galleryList' ? gallery : id === 'videoList' ? videoList : null,
    state,
    async id => { throw new Error('simulated IndexedDB read failure'); },
    'all', '', 0, 0, {}, {},
    { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
    { createElement: () => node() }
  );
  await api.renderGallery();
  assert.equal(gallery.children.length, 1, 'gallery must show a recoverable error card');
  assert.equal(gallery.children[0].children[0].textContent, '照片读取失败');
  assert.equal(gallery.children[0].children[2].dataset.deleteGalleryPhoto, 'album_1');
  await api.renderVideos();
  assert.equal(videoList.children.length, 1, 'video list must show a recoverable error card');
  assert.equal(videoList.children[0].children[0].textContent, '视频读取失败');
  assert.equal(videoList.children[0].children[2].dataset.deleteVideo, 'video_1');
  process.stdout.write('PASS gallery and video render tests (IndexedDB read failures remain visible and recoverable)\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
