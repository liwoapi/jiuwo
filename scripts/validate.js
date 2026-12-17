const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const css = fs.readFileSync('app.css', 'utf8');
const appCatalog = app.slice(0, app.indexOf('function makeInitialDesktopPages'));
const visibleApps = [...appCatalog.matchAll(/\['([^']+)','[^']+','[^']+'\]/g)].map(x => x[1]);
const appRoutes = new Set([...app.matchAll(/case '([^']+)':/g)].map(x => x[1]));
const missingRoutes = visibleApps.filter(id => !appRoutes.has(id));
const checks = [
  ['every visible app has its own route', missingRoutes.length === 0],
  ['separate Phone app label', app.includes("['phone','电话','☎']")],
  ['separate WeChat app entry', app.includes("['messages','微信','✉']")],
  ['messages route is not aliased to phone', !app.includes("if(app==='messages')app='phone'")],
  ['independent World Tree app', app.includes("case 'worldtree':")],
  ['independent Lorebook app', app.includes("case 'lorebook':")],
  ['independent Memory app', app.includes("case 'memories':")],
  ['independent Story app', app.includes("case 'story':")],
  ['independent Persona app', app.includes("case 'persona':")],
  ['independent API app', app.includes("case 'api':")],
  ['Persona consent gate', app.includes("role.sharePersona?state.profile||null:null")],
  ['memory review candidates', app.includes("status:'pending',epistemic_status:'inferred'")],
  ['video call is honestly marked unavailable', app.includes('视频通话尚未接入')],
  ['call history writes back to chat', app.includes("state.messages[activeCall.threadIndex].items.push")],
  ['failed chat sends remain visible and can be retried', app.includes("data-retry-thread=") && app.includes("sendThreadMessage(i,item.text,item)") && app.includes("outgoing.delivery='failed'")],
  ['Lorebook entries support scope, keywords, regex, priority and token budget', app.includes('loreScope') && app.includes('loreKeywords') && app.includes('loreRegex') && app.includes('lorePriority') && app.includes('loreBudget') && app.includes('loreRecursive')],
  ['Lorebook entry metadata is displayed in the list', app.includes('范围：') && app.includes('Token：')],
  ['Lorebook keyword and regex matching feed private chat context', app.includes('function selectLorebookEntries(role,message)') && app.includes('selectLorebookEntries(role,v)')],
  ['chat sends without model configuration remain queued locally', app.includes("outgoing.delivery='queued'")],
  ['music platform limitations are explicit', app.includes('未接入官方账号授权')],
  ['reminders support search and status filters', app.includes('function reminderList()') && app.includes('data-reminder-view=')],
  ['calendar events support editing', app.includes('data-event-edit=') && app.includes('dataset.eventEdit')],
  ['file manager supports search and rename', app.includes('function fileList()') && app.includes('dataset.fileRename')],
  ['gallery supports search, favorites and rename', app.includes('galleryFilter') && app.includes('dataset.galleryFavorite') && app.includes('dataset.galleryRename')],
  ['browser has bookmarks and history', app.includes('function browserHome()') && app.includes('function openBrowserTarget(value)')],
  ['local mail drafts can be edited and deleted', app.includes('dataset.editMail') && app.includes('dataset.deleteMail')],
  ['desktop photo slots are only generated on home page one', app.includes('if(index!==0)return') && app.includes('photoSlots(index)') && app.includes('photoSlots(0)')],
  ['memory candidates record source, confidence and validity metadata', app.includes("sourceType:'wechat_chat'") && app.includes("sourceType:'phone_call'") && app.includes('confidence:0.55') && app.includes('validUntil:null')],
  ['memory approval preserves provenance and version metadata', app.includes("provenance:{sourceType:candidate.sourceType||'legacy'") && app.includes('confirmedAt:Date.now()') && app.includes('version:1')],
  ['memory review UI displays source and confidence', app.includes('置信度：') && app.includes('来源未核验')],
  ['story workshop preserves legacy synopsis and initializes structured project', app.includes('function ensureStoryProject(role)') && app.includes('typeof role.storyline===\'string\'?role.storyline')],
  ['story workshop supports chapters and nested scenes', app.includes('function storyWorkshopHome(i)') && app.includes("act==='addChapter'") && app.includes("act==='addScene'")],
  ['story workshop supports tasks and branch selection', app.includes("act==='addTask'") && app.includes("act==='addBranch'") && app.includes("act==='selectBranch'")],
  ['story workshop supports checkpoint save and restore', app.includes("act==='createCheckpoint'") && app.includes("act==='restoreCheckpoint'")],
  ['story project is included in role version snapshots', app.includes("'storyProject'")],
  ['mainline chat receives structured chapter, scene, branch and task context', app.includes('storyContext=storyProject?') && app.includes('activeBranch:storyProject.branches.find(x=>x.selected)') && app.includes('openTasks:storyProject.tasks.filter(t=>!t.done)')],
  ['private chat is explicitly isolated from automatic mainline progression', app.includes('私人聊天，不要擅自推进主线剧情')],
  ['story graph links are stored and editable', app.includes('p.links=Array.isArray(p.links)?p.links:[]') && app.includes("act==='addLink'") && app.includes("act==='deleteLink'")],
  ['story graph rejects self-links and duplicate directed links', app.includes('from===to') && app.includes('p.links.some(x=>x.from===from&&x.to===to)')],
  ['story graph cleans links when chapters or scenes are deleted', app.includes('p.links=p.links.filter(x=>!removed.includes(x.from)&&!removed.includes(x.to))')],
  ['story timeline events are stored and sorted by story date', app.includes('p.timeline=Array.isArray(p.timeline)?p.timeline:[]') && app.includes("act==='addTimeline'") && app.includes("(a.date||'').localeCompare(b.date||'')")],
  ['story tasks support dependencies and prevent premature completion', app.includes('t.dependsOn=Array.isArray(t.dependsOn)?t.dependsOn:[]') && app.includes("act==='editTask'") && app.includes('前置任务尚未完成')],
  ['story task dependency cycles are rejected', app.includes('依赖关系不能形成循环')],
  ['story branches support declarative variable conditions', app.includes('p.variables=Array.isArray(p.variables)?p.variables:[]') && app.includes("act==='addVariable'") && app.includes("act==='editVariable'") && app.includes("act==='selectBranch'") && app.includes('storyConditionOperator')],
  ['story branch conditions are evaluated without dynamic code execution', app.includes("c.operator==='eq'") && app.includes("c.operator==='neq'") && app.includes("c.operator==='gt'") && !app.includes('eval(')],
  ['story variables and timeline enter mainline context', app.includes('variables:storyProject.variables||[]') && app.includes('timeline:storyProject.timeline||[]')],
  ['memory approval detects likely duplicates and requires explicit confirmation', app.includes('possible_duplicate') && app.includes('确认才会写入') && app.includes('confirmed_duplicate')],
  ['memory duplicate comparison normalizes punctuation and avoids empty matches', app.includes('replace(/[\\s\\p{P}\\p{S}]+/gu') && app.includes('content.length>20')],



  ['service worker cache version bumped', sw.includes('jiuwo-rebuild-v77')],
  ['backup and cloud restore share snapshot normalization', app.includes('nextState=normalizeSnapshot(payload.data)') && app.includes('nextState=normalizeSnapshot(b.data)')],
  ['photo slots render with stale-read protection', app.includes('photoRenderToken') && app.includes('token!==photoRenderToken')],
  ['desktop photo order is validated as a complete permutation', app.includes('desktopPhotoOrder') && app.includes('new Set(photoOrder).size!==3')],
  ['IndexedDB writes, reads and deletes handle aborted transactions', app.includes('tx.onabort=()=>reject(tx.error||Error(\'媒体写入事务已中止\'))') && app.includes('媒体读取事务已中止') && app.includes('媒体删除事务已中止')],
  ['user media cleanup reports asynchronous deletion failures', app.includes('function cleanupMedia(id)') && app.includes('媒体清理失败')],
  ['service worker only caches same-origin resources', sw.includes('url.origin!==self.location.origin')],
  ['offline fallback only returns the app shell for navigation', sw.includes("e.request.mode==='navigate'?caches.match('/')")],
  ['local and cloud restore operations are serialized', app.includes('restoreBusy=false') && app.includes('if(restoreBusy||cloudBackupBusy)') && app.includes('finally{restoreBusy=false}')],
  ['failed restore attempts re-render the restored previous state', app.includes('try{render()}catch(renderError){}toast(\'导入失败：\'') && app.includes('try{render()}catch(renderError){}setCloudStatus(\'云端恢复失败：\'')],
  ['media batch imports rollback partial files and state on failure', app.includes('async function importMediaBatch') && app.includes('for(let id of created.reverse())try{await mediaDelete(id)') && app.includes('state=previousState')],
  ['video, music, gallery and file imports use transactional batch helper', app.includes("importMediaBatch(files,'videos'") && app.includes("importMediaBatch(files,'music'") && app.includes("importMediaBatch(files,'photos'") && app.includes("importMediaBatch(files,'files'")],
  ['media file inputs reset after success or failure', (app.match(/finally\(\(\)=>\{e\.target\.value=''\}\)/g)||[]).length>=4],
  ['media inventory reads handle aborted transactions', app.includes('媒体清单读取事务已中止')],
  ['backup export rejects invalid media blobs and handles FileReader abort', app.includes('备份中存在无效媒体：') && app.includes('媒体文件读取已取消')],
  ['photo slot replacement rolls back media and state on failure', app.includes('async function setPhotoSlot') && app.includes('previousBlob=await mediaGet(\'photo_\'+key)') && app.includes('照片未能保存')],
  ['cloud backup publishes new manifest before deleting stale media', app.indexOf("from('device_settings').upsert") < app.indexOf("from(CLOUD_BUCKET).remove(stale)") && app.includes('newlyUploaded.push(path)')],
  ['cloud backup uses versioned immutable media paths', app.includes('backup-media/\'+safeId+\'_\'+(r.updatedAt||0)+\'_') && app.includes('upload(path,r.blob,{upsert:false')],
  ['cloud backup only updates local media flags after remote commit', app.includes('setMediaCloudFlag(item.id,false,cloudData)') && app.indexOf("from('device_settings').upsert") < app.indexOf('for(let item of manifest)setMediaCloudFlag(item.id,false)')],
  ['cloud restore validates media ownership, paths, ids, size and MIME type', app.includes('function validateCloudMediaEntry') && app.includes('item.path.startsWith(userId+\'/backup-media/\')') && app.includes('item.size>20*1024*1024') && app.includes('data.size!==item.size')],
  ['cloud backup marks unsupported photos as local-only and excludes them from payload', app.includes("if(id.startsWith('photo_'))") && app.includes("['files','music','recordings','videos','photos']")],
  ['same-account cloud restore preserves local-only photo media and photo records', app.includes("localOnly.photos.map(x=>'photo_'+x.key)") && app.includes('mergeLocalOnlyPhotos(nextState,localOnly.photos)')],
  ['same-account cloud restore detects photos omitted by older backup manifests', app.includes('function collectLocalOnlyPhotos') && app.includes('collectLocalOnlyPhotos(state.photos,localRecords,payload.media)')],
  ['local backup import validates media ids, base64 data and declared sizes', app.includes('function validateBackupMediaEntry') && app.includes('备份媒体大小与清单不一致：') && app.includes('dataUrlBlob(m.data,m.type)')],
  ['gallery and video renderers expose missing media and IndexedDB failures', app.includes('function appendMediaErrorCard') && app.includes('照片读取失败') && app.includes('视频读取失败') && app.includes('照片文件缺失') && app.includes('视频文件缺失')],
  ['data restore invalidates stale media renders and releases object URLs', (app.match(/releaseMediaObjectUrls\(\)/g)||[]).length>=4 && app.includes('photoRenderToken++;galleryRenderToken++;videoRenderToken++') && app.includes('URL.revokeObjectURL(videoUrls[key])')],
  ['media write versions advance monotonically even within one millisecond', app.includes('function nextMediaUpdatedAt') && app.includes('request.result?.updatedAt') && app.includes('nextMediaUpdatedAt(Date.now(),request.result?.updatedAt)')],
  ['deleting the active music track stops playback and revokes its object URL', app.includes('if(currentAudio===m.id)releaseCurrentAudio()') && app.includes('function releaseCurrentAudio(){') && app.includes("player.removeAttribute('src');player.load()")],
  ['video players and object URLs are released on refresh and when leaving the video app', app.includes('function releaseVideoObjectUrls(){') && app.includes("if(c.app!=='video')releaseVideoObjectUrls()") && app.includes('let token=++videoRenderToken;releaseVideoObjectUrls();')],
  ['photo slots support keyboard activation without intercepting their remove buttons', app.includes("photoSlot=e.target.closest?.('[data-photo-slot]')") && app.includes("e.key==='Enter'||e.key===' '") && app.includes("!e.target.closest('[data-remove-photo]')")],
  ['every application subpage receives three stable photo slots', app.includes('return body+pagePhotoSlots(app,sub)') && app.includes("function pagePhotoSlots(app,sub){let pageKey=encodeURIComponent(app+'_'+(sub||'main'))") && app.includes("map(i=>'<div class=\"photo-slot page-photo\"")],
  ['search, drawer, control center and lock screen each expose three photo slots', app.includes("pagePhotoSlots('search','main')") && app.includes("pagePhotoSlots('drawer','main')") && app.includes("pagePhotoSlots('system','panel')") && app.includes("pagePhotoSlots('lock','screen')")],
  ['keyboard focus is visibly indicated on photo slots', css.includes('.photo-slot:focus-visible{outline:3px solid var(--lav);outline-offset:3px}')],
  ['lock screen and control center photo slots receive their intended layout rules', css.includes('.system-overlay .page-photo-slots') && css.includes('.lock-overlay .page-photo-slots{max-width:420px;margin:18px auto}')],
  ['photo slot removal controls have accessible labels', app.includes('remove.dataset.removePhoto=k') && app.includes("remove.setAttribute('aria-label','删除照片')")],
  ['snapshot restore sanitizes wallet ledger entries and order line items', app.includes("typeof x.title==='string'&&Number.isFinite(Number(x.delta))") && app.includes("s.orders=s.orders.filter(o=>typeof o.id==='string'") && app.includes("item.id==='string'&&Number.isFinite(Number(item.qty))")],
  ['snapshot restore filters malformed records, cart quantities and stale music references', app.includes("s.cart=s.cart.filter(x=>typeof x.id==='string'") && app.includes("musicQueue','musicFavorites','musicRecent") && app.includes("s.installedApps=[...new Set(s.installedApps.filter") && app.includes("s.desktopPages=Array.isArray(s.desktopPages)?s.desktopPages.filter(Array.isArray).map(page=>page.filter")]
];
let failed = false;
for (const [name, ok] of checks) {
  process.stdout.write((ok ? 'PASS ' : 'FAIL ') + name + '\n');
  if (!ok) failed = true;
}
if (failed) process.exit(1);
