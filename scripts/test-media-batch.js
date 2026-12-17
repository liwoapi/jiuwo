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
  process.stdout.write('PASS media batch import runtime tests (partial write rollback, quota rollback, success, empty batch)\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
