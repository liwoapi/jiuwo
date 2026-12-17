const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('async function cloudBackupNow(');
const end = app.indexOf('\nasync function cloudDeleteBackup()', start);
assert.ok(start >= 0 && end > start, 'cloud backup function must exist');
const source = app.slice(start, end);

function createHarness({ failUpsert = false, matchingOldMedia = false } = {}) {
  const calls = [];
  const statuses = [];
  const stored = [];
  const oldPath = 'user/backup-media/old-version';
  const oldMedia = matchingOldMedia
    ? [{ id: 'photo_1', path: oldPath, size: 3, type: 'image/jpeg', updatedAt: 2 }]
    : [{ id: 'old_media', path: oldPath, size: 3, type: 'image/jpeg', updatedAt: 1 }];
  const old = {
    settings: { media: oldMedia },
    updated_at: '2020-01-01T00:00:00.000Z'
  };
  const cloudClient = {
    from(table) {
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() { return { data: old, error: null }; },
        async upsert(value) {
          calls.push({ op: 'upsert', table, value });
          return { error: table === 'device_settings' && failUpsert ? new Error('simulated manifest commit failure') : null };
        }
      };
    },
    storage: {
      from() {
        return {
          async upload(path, blob, options) {
            calls.push({ op: 'upload', path, options });
            return { error: null };
          },
          async remove(paths) {
            calls.push({ op: 'remove', paths });
            return { error: null };
          }
        };
      }
    }
  };
  const state = {
    settings: { cloudSync: true, lastCloudBackup: '2020-01-01T00:00:00.000Z' },
    files: [], music: [], recordings: [], videos: [], messages: [],
    profile: { name: 'Test' }
  };
  const records = [{
    id: 'photo_1',
    blob: new Blob(['img'], { type: 'image/jpeg' }),
    updatedAt: 2
  }];
  const api = new Function(
    'restoreBusy', 'cloudBackupBusy', 'cloudSyncTimer', 'cloudClient',
    'cloudUser', 'state', 'queueCloudSync', 'toast', 'setCloudStatus',
    'openModal', 'CLOUD_DEVICE_KEY', 'mediaRecords', 'CLOUD_BUCKET',
    'structuredClone', 'setMediaCloudFlag', 'localStorage', 'KEY', '$',
    source + ';return cloudBackupNow'
  )(
    false, false, null, cloudClient, { id: 'user' }, state,
    () => {}, () => {}, value => statuses.push(value), () => {},
    'device-key', async () => records, 'bucket', structuredClone,
    () => {}, { setItem: (key, value) => stored.push({ key, value }) },
    'JIUWO_TEST_KEY', () => null
  );
  return { run: api, calls, statuses, stored, oldPath };
}

function testCloudMediaManifestValidation() {
  const start = app.indexOf('function validateCloudMediaEntry(');
  const end = app.indexOf('\nasync function restoreCloudPayload(', start);
  assert.ok(start >= 0 && end > start, 'cloud media validator must exist');
  const validator = new Function('Error', app.slice(start, end) + ';return validateCloudMediaEntry')(Error);
  const ids = new Set();
  const paths = new Set();
  const valid = {
    id: 'photo_gallery_1',
    path: 'user/backup-media/photo_1_123',
    size: 3,
    type: 'image/jpeg'
  };
  assert.equal(validator({ ...valid }, 'user', ids, paths).id, valid.id);
  assert.throws(() => validator({ ...valid, id: 'video_2', path: 'other/backup-media/file' }, 'user', new Set(), new Set()), /无效、越权或重复/);
  assert.throws(() => validator({ ...valid, path: 'user/backup-media/../private' }, 'user', new Set(), new Set()), /无效、越权或重复/);
  assert.throws(() => validator({ ...valid, id: 'unknown_2' }, 'user', new Set(), new Set()), /无效、越权或重复/);
  assert.throws(() => validator({ ...valid, type: 'application/x-executable' }, 'user', new Set(), new Set()), /无效、越权或重复/);
  assert.throws(() => validator({ ...valid, size: 20 * 1024 * 1024 + 1 }, 'user', new Set(), new Set()), /无效、越权或重复/);
  assert.throws(() => validator({ ...valid }, 'user', ids, paths), /无效、越权或重复/);
  const duplicatePath = new Set([valid.path]);
  assert.throws(() => validator({ ...valid, id: 'photo_gallery_2' }, 'user', new Set(), duplicatePath), /无效、越权或重复/);
}

function testLegacyCloudPhotoRecovery() {
  const start = app.indexOf('function collectLocalOnlyPhotos(');
  const end = app.indexOf('\nfunction mergeLocalOnlyPhotos(', start);
  assert.ok(start >= 0 && end > start, 'legacy local photo collector must exist');
  const collect = new Function(app.slice(start, end) + ';return collectLocalOnlyPhotos')();
  const photos = [
    { key: 'gallery_old', name: 'old-large.jpg', media: true },
    { key: 'gallery_synced', name: 'synced.jpg', media: true },
    { key: 'gallery_flagged', name: 'flagged.jpg', media: true, cloudLocalOnly: true }
  ];
  const records = [
    { id: 'photo_gallery_old' },
    { id: 'photo_gallery_synced' }
  ];
  const remote = [{ id: 'photo_gallery_synced' }];
  const preserved = collect(photos, records, remote);
  assert.deepEqual(preserved.map(x => x.key), ['gallery_old', 'gallery_flagged']);
}

function testLocalOnlyPhotoPreservation() {
  const start = app.indexOf('function mergeLocalOnlyPhotos(');
  const end = app.indexOf('\nasync function cloudBackupNow(', start);
  assert.ok(start >= 0 && end > start, 'local-only photo helpers must exist');
  const helpers = new Function('state', app.slice(start, end) + ';return { mergeLocalOnlyPhotos, setMediaCloudFlag }');
  const state = { photos: [{ key: 'gallery_1', name: 'large.jpg' }] };
  const api = helpers(state);
  api.setMediaCloudFlag('photo_gallery_1', true);
  assert.equal(state.photos[0].cloudLocalOnly, true, 'oversized or unsupported photo should be marked local-only');
  const target = { photos: [{ key: 'gallery_1', name: 'cloud-copy.jpg' }] };
  api.mergeLocalOnlyPhotos(target, [{ key: 'gallery_1', name: 'local.jpg' }, { key: 'gallery_2', name: 'another-local.jpg' }]);
  assert.equal(target.photos.length, 2, 'existing cloud photo key is not duplicated');
  assert.equal(target.photos[0].name, 'cloud-copy.jpg', 'cloud copy is retained when keys match');
  assert.equal(target.photos[1].name, 'another-local.jpg', 'local-only photo is merged');
}

async function main() {
  {
    const h = createHarness();
    await h.run(true, false);
    const upload = h.calls.findIndex(x => x.op === 'upload');
    const commit = h.calls.findIndex(x => x.op === 'upsert' && x.table === 'device_settings');
    const cleanup = h.calls.findIndex(x => x.op === 'remove' && x.paths.includes(h.oldPath));
    assert.ok(upload >= 0 && commit > upload && cleanup > commit, 'new manifest must commit before stale media cleanup');
    const payload = h.calls[commit].value.settings;
    assert.notEqual(payload.media[0].path, h.oldPath, 'changed media must use an immutable versioned path');
    assert.equal(h.stored.length, 1, 'local backup timestamp is persisted after cloud commit');
  }
  {
    const h = createHarness({ failUpsert: true });
    await h.run(true, false);
    const removals = h.calls.filter(x => x.op === 'remove').flatMap(x => x.paths);
    assert.equal(removals.length, 1, 'failed manifest commit only removes this attempt’s uploaded object');
    assert.notEqual(removals[0], h.oldPath, 'previous cloud backup media must be preserved on commit failure');
    assert.ok(h.statuses.some(x => x.includes('云端备份失败')));
    assert.equal(h.stored.length, 0, 'failed cloud commit must not advance local backup timestamp');
  }
  {
    const h = createHarness({ matchingOldMedia: true });
    await h.run(true, false);
    assert.equal(h.calls.filter(x => x.op === 'upload').length, 0, 'unchanged media reuses the previous immutable path');
    const commit = h.calls.find(x => x.op === 'upsert' && x.table === 'device_settings');
    assert.equal(commit.value.settings.media[0].path, h.oldPath);
    assert.equal(h.calls.filter(x => x.op === 'remove').length, 0);
  }
  testCloudMediaManifestValidation();
  testLocalOnlyPhotoPreservation();
  testLegacyCloudPhotoRecovery();
  process.stdout.write('PASS cloud backup and restore tests (atomic commit, manifest validation, local-only and legacy photo preservation)\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
