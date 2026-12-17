import { loadState, saveState, addAsset, getAsset, listAssets, removeAsset, downloadBackup, restoreFullBackup, uid } from "./core/store.js";
import { APP_REGISTRY, getApp } from "./core/registry.js";
import { renderDesktop, bindDesktop, addPhotoWidget, addAppToPage, setWidgetPhoto, removeDesktopItem, resizeDesktopItem } from "./core/desktop.js";
import { renderApp, drawer, esc, empty, selectedRole, selectedSession } from "./apps/views.js";
import { createGame, applyGameAction, renderGame } from "./apps/games.js";

const $=id=>document.getElementById(id);
let state,activeView="home",recentApps=[],toastTimer=null,splitApps=null,calcValue="0",toastQueue=Promise.resolve();
const openApps=new Set(["home"]);
const fmt=v=>new Date(v||Date.now()).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
function toast(message){const el=$("toast");if(!el)return;el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2500);}
function ensureState(){
 state.ui=state.ui||{activeRoleId:null,activeSessionId:null,activeNoteId:null,currentApp:"home"};recentApps=Array.isArray(state.ui.recentApps)?state.ui.recentApps.filter(id=>getApp(id)):[];
 state.desktop=state.desktop||{activePage:0,pages:[]};
 state.settings=state.settings||{};
 state.settings.notifications={enabled:true,...state.settings.notifications};
 state.settings.cloudSync={enabled:false,...state.settings.cloudSync};
 state.settings.apiProfiles=state.settings.apiProfiles||[];
 state.iconSettings={size:38,labelSize:9,radius:13,gridColumns:4,...state.iconSettings};
 for(const k of ["roles","personas","worlds","lorebooks","memories","sessions","groups","messages","posts","contacts","circles","notifications","gallery","musicLibrary","files","notes","stories"])if(!Array.isArray(state[k]))state[k]=[];
 state.wallet=state.wallet||{balance:0,ledger:[]};state.market=state.market||{cart:{},orders:[]};state.games=state.games||{saves:{},history:[]};
}
async function save(){try{await saveState(state);return true;}catch(e){toast(e.message);return false;}}
function setView(id){activeView=id;document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id===id));$("topbar").classList.toggle("visible",id!=="home-view");$("topbar-title").textContent=id==="home-view"?"酒窝":id==="drawer-view"?"应用抽屉":getApp(state.ui.currentApp)?.name||"酒窝";$("topbar-subtitle").textContent=id==="home-view"?"JIUWO · YOUR LITTLE WORLD":"JIUWO";$("viewport").scrollTop=0;}
function pushRecent(id){if(id==="home"||id==="drawer")return;recentApps=recentApps.filter(x=>x!==id);recentApps.unshift(id);recentApps=recentApps.slice(0,12);if(state?.ui)state.ui.recentApps=[...recentApps];}
async function renderHome(){await renderDesktop(state,{openApp,action:desktopAction});const d=new Date();$("status-time").textContent=d.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});$("home-clock").textContent=$("status-time").textContent;$("home-date").textContent=d.toLocaleDateString("zh-CN",{month:"long",day:"numeric",weekday:"long"});const wall=state.settings.wallpaper;const layer=$("wallpaper-layer");if(wall){layer.style.backgroundImage='url("'+wall+'")';layer.classList.add("has-wallpaper");}else if(state.settings.wallpaperAssetId){const url=await assetUrl(state.settings.wallpaperAssetId);layer.style.backgroundImage=url?'url("'+url+'")':"";layer.classList.toggle("has-wallpaper",!!url);}else{layer.style.backgroundImage="";layer.classList.remove("has-wallpaper");}}
async function renderDrawerView(){const cats=["全部",...new Set(APP_REGISTRY.filter(a=>state.installedApps.includes(a.id)).map(a=>a.category))];$("drawer-categories").innerHTML=cats.map(c=>'<button class="'+((state.ui.drawerCategory||"全部")===c?"active":"")+'" data-drawer-category="'+esc(c)+'">'+esc(c)+'</button>').join("");$("drawer-grid").innerHTML=drawer(state,$("app-search").value||"",state.ui.drawerCategory||"全部");}
async function openApp(id){
 const app=getApp(id);if(!app){toast("应用不存在");return;}
 if(app.external){window.open(app.url,"_blank","noopener");return;}
 if(!state.installedApps.includes(id)){toast("请先在应用商店安装");openApp("appstore");return;}
 splitApps=null;state.ui.currentApp=id;state.ui.activeSessionId=id==="messages"?state.ui.activeSessionId:null;pushRecent(id);setView("app-view");
 $("topbar-title").textContent=app.name;$("topbar-subtitle").textContent=app.category+" · JIUWO";
 await renderAppPage(id);await save();
}
async function renderAppPage(id){
 const html=await renderApp(id,state);$("app-view-inner").innerHTML=html;
 if(id==="messages"&&state.ui.activeSessionId){const log=$("chat-log");if(log)log.scrollTop=log.scrollHeight;}
 if(id==="notes")bindNoteAutosave();
 if(id==="games"&&state.games.active)$("app-view-inner").insertAdjacentHTML("beforeend",'<div id="active-game" class="card">'+renderGame(state.games.active)+'</div>');
}
async function openDrawer(){state.ui.currentApp="drawer";setView("drawer-view");await renderDrawerView();}
function openOverlay(html){$("overlay-panel").innerHTML=html;$("overlay").classList.add("open");$("overlay").setAttribute("aria-hidden","false");}
function closeOverlay(){$("overlay").classList.remove("open");$("overlay").setAttribute("aria-hidden","true");}
function desktopAction(kind,payload){
 if(kind==="edit-photo"){editPhotoWidget(payload);return;}
 if(kind==="open-widget"){if(payload==="weather")openApp("weather");else if(payload==="clock")openApp("clock");else if(payload==="date")openApp("calendar");else if(payload==="roles")openApp("characters");return;}
 if(kind==="add-app"){chooseDesktopApp(payload);return;}
 if(kind==="context-item"){showDesktopContext(payload);return;}
 if(kind==="managePages"){managePages();return;}
}
async function chooseDesktopApp(pageIndex){
 const items=APP_REGISTRY.filter(a=>state.installedApps.includes(a.id));
 openOverlay('<h2>添加应用到桌面</h2><p class="hint">选择一个已安装应用，桌面快捷方式不会复制应用本体。</p><div class="app-grid">'+items.map(a=>'<button class="app-icon" data-action="place-app:'+pageIndex+':'+a.id+'"><span class="icon-art">'+esc(a.glyph)+'</span><span class="app-label">'+esc(a.name)+'</span></button>').join("")+'</div><div class="overlay-actions">'+buttonHtml("close-overlay","取消")+'</div>');
}
function buttonHtml(action,label){return '<button class="secondary-button" data-action="'+action+'">'+label+'</button>';}
function editPhotoWidget(itemId){
 const assets=window.__assetCache||[];
 openOverlay('<h2>照片组件</h2><p class="hint">可更换照片、调整组件尺寸或移除组件。每个桌面页均可放多个照片组件。</p><div class="photo-grid">'+assets.map(a=>'<button class="photo-choice" data-action="widget-photo:'+itemId+':'+a.id+'">'+(a.preview?'<img src="'+a.preview+'">':"")+'<small>'+esc(a.name)+'</small></button>').join("")+'</div><div class="overlay-actions"><button class="secondary-button" data-action="resize-widget:'+itemId+':2:2">中型</button><button class="secondary-button" data-action="resize-widget:'+itemId+':4:3">大型</button></div><div class="overlay-actions"><button class="danger-button" data-action="remove-widget:'+itemId+'">移除组件</button><button class="secondary-button" data-action="close-overlay">完成</button></div>');
}
async function refreshAssetCache(){
 const assets=await listAssets("image");
 window.__assetCache=await Promise.all(assets.map(async a=>({...a,preview:await assetUrl(a.id)})));
}
function showDesktopContext(info){
 const page=state.desktop.pages.find(p=>p.id===info.pageId),item=page?.items.find(x=>x.id===info.itemId);if(!item)return;
 let html='<h3>桌面项目</h3>';
 if(item.type==="app"){
  const app=getApp(item.app);html+='<b>'+esc(app?.name||item.app)+'</b>'+buttonHtml("customize-icon:"+item.app,"自定义图标与名称")+buttonHtml("remove-desktop-item:"+info.pageId+":"+info.itemId,"从桌面移除")+buttonHtml("open-app:"+item.app,"打开应用");
 }else{
  html+='<b>照片组件</b>'+buttonHtml("edit-widget:"+item.id,"更换照片 / 调整大小")+buttonHtml("remove-widget:"+item.id,"移除组件");
 }
 html+=buttonHtml("close-overlay","完成");
 openOverlay(html);
}
function managePages(){
 openOverlay('<h2>桌面分页管理</h2>'+state.desktop.pages.map((p,i)=>'<div class="list-item"><div class="grow"><b>'+esc(p.name||"桌面 "+(i+1))+'</b><div class="hint">'+p.items.length+' 个项目</div></div>'+buttonHtml("go-page:"+i,"打开")+buttonHtml("rename-page:"+i,"重命名")+(state.desktop.pages.length>1?buttonHtml("delete-page:"+i,"删除"):"")+'</div>').join("")+'<div class="overlay-actions">'+buttonHtml("add-page","＋ 新增分页")+buttonHtml("close-overlay","完成")+'</div>');
}
function showShade(force){const shade=$("shade");const open=force===undefined?!shade.classList.contains("open"):force;shade.classList.toggle("open",open);shade.setAttribute("aria-hidden",String(!open));if(open)renderNotifications();}
function renderNotifications(){
 const rows=state.notifications.slice(0,30);
 $("notification-list").innerHTML=rows.map(n=>'<button class="notification-item" data-notification="'+n.id+'"><b>'+esc(n.title||"酒窝通知")+'</b><p>'+esc(n.body||"")+'</p><small>'+fmt(n.createdAt)+(n.readAt?" · 已读":" · 未读")+'</small></button>').join("")||'<div class="empty-state">暂无新通知</div>';
 $("lock-notifications").innerHTML=rows.slice(0,3).map(n=>'<div class="notification-item"><b>'+esc(n.title)+'</b><p>'+esc(n.body)+'</p></div>').join("");
}
function notifyRole(role,session,content){
 if(!state.settings.notifications.enabled)return;
 state.notifications.unshift({id:uid(),kind:"message",title:role.name+" 发来消息",body:String(content).slice(0,120),characterId:role.id,sessionId:session.id,createdAt:new Date().toISOString(),readAt:null});
 state.notifications=state.notifications.slice(0,80);save();renderNotifications();if(document.hidden||state.ui.currentApp!=="messages")toast(role.name+" 发来新消息");
}
function openNotification(id){
 const n=state.notifications.find(x=>x.id===id);if(!n)return;
 n.readAt=new Date().toISOString();showShade(false);
 if(n.sessionId){state.ui.activeSessionId=n.sessionId;openApp("messages");}else if(n.characterId){state.ui.activeRoleId=n.characterId;openApp("characters");}
 save();
}
function makeSession(roleIds,type="direct",title=""){
 const id=uid();const s={id,type,title:title||(roleIds.map(rid=>state.roles.find(r=>r.id===rid)?.name||"角色").join("、")||"新会话"),characterIds:roleIds,messages:[],settings:{},createdAt:new Date().toISOString()};
 state.sessions.unshift(s);state.ui.activeSessionId=id;return s;
}
function showCreateRole(){
 openOverlay('<h2>创建角色</h2>'+fieldHtml("角色名称","role-name","")+"<label class='field-label'>人物设定</label><textarea id='role-description' class='field' placeholder='外貌、性格、背景、说话方式…'></textarea><div class='overlay-actions'>"+buttonHtml("save-role","创建角色")+buttonHtml("close-overlay","取消")+"</div>");
}
function fieldHtml(label,id,placeholder){return '<label class="field-label">'+label+'</label><input id="'+id+'" class="field" placeholder="'+placeholder+'">';}
function editRole(id){
 const r=state.roles.find(x=>x.id===id);if(!r)return;
 openOverlay('<h2>编辑角色</h2>'+fieldHtml("角色名称","edit-role-name","")+ '<input type="hidden" id="edit-role-id" value="'+id+'"><label class="field-label">人物设定</label><textarea id="edit-role-description" class="field">'+esc(r.description||"")+'</textarea><div class="overlay-actions">'+buttonHtml("save-role-edit","保存")+buttonHtml("delete-role:"+id,"删除角色")+buttonHtml("close-overlay","取消")+'</div>');
 $("edit-role-name").value=r.name;
}
function importRoleFile(file){
 if(!file)return;
 const reader=new FileReader();
 reader.onload=async ()=>{
  try{
   let obj;
   if(file.name.toLowerCase().endsWith(".json"))obj=JSON.parse(reader.result);
   else if(file.name.toLowerCase().endsWith(".png"))obj=parsePngCard(reader.result);
   else throw new Error("目前支持 JSON 和 PNG metadata 角色卡；CharX 导入还未完成。");
   const data=obj.data||obj,cardName=data.name||data.char_name||data.character_name||obj.name||file.name.replace(/\.[^.]+$/,"");
   const desc=data.description||data.personality||data.persona||data.char_persona||"";
   const id=uid();
   const role={id,name:cardName,description:desc,card:{raw:obj,format:file.name.endsWith(".png")?"png":"json"},preferences:[],versions:[{id:uid(),createdAt:new Date().toISOString(),description:desc}],worldTreeIds:[],lorebookIds:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
   state.roles.push(role);
   const lore=data.character_book||data.world_info||data.lorebook;
   if(lore){const entries=lore.entries||lore;state.lorebooks.push({id:uid(),characterId:id,title:"导入世界书",entries:Array.isArray(entries)?entries:[],createdAt:new Date().toISOString()});}
   state.ui.activeRoleId=id;
   await save();closeOverlay();toast("角色卡已导入，原始字段已保留");await openApp("characters");
  }catch(e){toast("导入失败："+e.message);}
 };
 if(file.name.toLowerCase().endsWith(".png"))reader.readAsArrayBuffer(file);else reader.readAsText(file);
}
function parsePngCard(buffer){
 const bytes=new Uint8Array(buffer);const view=new DataView(buffer);
 const signature=[137,80,78,71,13,10,26,10];if(signature.some((b,i)=>bytes[i]!==b))throw new Error("文件不是有效 PNG。");
 let offset=8;
 while(offset+12<bytes.length){
  const length=view.getUint32(offset);const type=String.fromCharCode(...bytes.slice(offset+4,offset+8));const data=bytes.slice(offset+8,offset+8+length);
  if(type==="tEXt"){
   const zero=data.indexOf(0);const key=new TextDecoder().decode(data.slice(0,zero));const val=new TextDecoder().decode(data.slice(zero+1));
   if(key==="chara"){const raw=decodeBase64Utf8(val);return JSON.parse(raw);}
  }
  if(type==="iTXt"){
   const text=new TextDecoder().decode(data);if(text.startsWith("chara\0")){const parts=text.split("\0");return JSON.parse(decodeBase64Utf8(parts.at(-1)));}
  }
  offset+=12+length;if(type==="IEND")break;
 }
 throw new Error("PNG 中没有找到支持的角色卡 metadata。");
}
function decodeBase64Utf8(value){const raw=atob(value);const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));return new TextDecoder().decode(bytes);}
async function createChatForRole(){
 if(!state.roles.length){toast("请先创建角色");return;}
 openOverlay('<h2>新建私聊</h2><select class="field" id="new-chat-role">'+state.roles.map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join("")+'</select><div class="overlay-actions">'+buttonHtml("confirm-new-chat","开始聊天")+buttonHtml("close-overlay","取消")+'</div>');
}
function createGroupDialog(){
 if(!state.roles.length){toast("请先创建角色");return;}
 openOverlay('<h2>新建群聊</h2>'+fieldHtml("群名称","group-name","给这个群聊起个名字")+state.roles.map(r=>'<label class="check-row"><input type="checkbox" value="'+r.id+'" data-group-role> '+esc(r.name)+'</label>').join("")+'<div class="overlay-actions">'+buttonHtml("confirm-new-group","创建群聊")+buttonHtml("close-overlay","取消")+'</div>');
}
function apiProfileDialog(id=null){
 const p=state.settings.apiProfiles.find(x=>x.id===id)||{name:"",protocol:"openai",baseUrl:"",apiKey:"",model:""};
 openOverlay('<h2>'+(id?"编辑服务商":"添加 API 服务商")+'</h2><input type="hidden" id="api-id" value="'+(id||"")+'">'+fieldHtml("名称","api-name","例如 OpenRouter")+'<label class="field-label">协议</label><select id="api-protocol" class="field"><option value="openai">OpenAI Compatible</option><option value="anthropic">Anthropic</option><option value="gemini">Gemini</option></select>'+fieldHtml("Base URL","api-base","https://example.com/v1")+fieldHtml("API Key","api-key","密钥")+'<input type="hidden" id="api-model" value="">'+fieldHtml("模型 ID","api-model-field","模型名称")+'<div class="overlay-actions">'+buttonHtml("save-api-profile","保存")+buttonHtml("close-overlay","取消")+'</div>');
 $("api-name").value=p.name;$("api-protocol").value=p.protocol;$("api-base").value=p.baseUrl;$("api-key").value=p.apiKey;$("api-model-field").value=p.model;
}
function promptDialog(title,placeholder,action,initial=""){
 openOverlay('<h2>'+title+'</h2><textarea class="field" id="prompt-value" placeholder="'+placeholder+'">'+esc(initial)+'</textarea><div class="overlay-actions">'+buttonHtml(action,"保存")+buttonHtml("close-overlay","取消")+'</div>');
}
function placeWidgetDialog(assetId){
 openOverlay('<h2>把照片放到哪个桌面？</h2>'+state.desktop.pages.map((p,i)=>'<button class="list-item" data-action="place-widget:'+assetId+':'+i+'"><b>'+esc(p.name||"桌面 "+(i+1))+'</b><span class="hint">'+p.items.length+' 个项目</span></button>').join("")+'<div class="overlay-actions">'+buttonHtml("add-page","＋ 新建桌面")+buttonHtml("close-overlay","取消")+'</div>');
}
function widgetPicker(){
 const i=state.desktop.activePage;
 openOverlay('<h2>添加桌面组件</h2><p class="hint">每个分页都可以放多个照片组件，支持小、中、大尺寸。</p><div class="feature-grid">'+[
 ["photo","照片组件"],["clock","时钟"],["date","日历"],["weather","天气"],["roles","角色摘要"]
 ].map(x=>'<button class="feature-tile" data-action="add-widget-type:'+i+':'+x[0]+'"><b>'+x[1]+'</b><small>添加到当前桌面</small></button>').join("")+'</div>'+buttonHtml("close-overlay","关闭"));
}
function saveRoleFromDialog(){
 const name=$("role-name").value.trim();if(!name){toast("请填写角色名称");return;}
 const description=$("role-description").value.trim();const r={id:uid(),name,description,preferences:[],versions:[],worldTreeIds:[],lorebookIds:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
 state.roles.push(r);state.ui.activeRoleId=r.id;state.ui.characterDetailId=r.id;save();closeOverlay();openApp("characters");
}
function saveRoleEdit(){
 const id=$("edit-role-id").value,r=state.roles.find(x=>x.id===id);if(!r)return;
 r.name=$("edit-role-name").value.trim()||r.name;r.description=$("edit-role-description").value;r.updatedAt=new Date().toISOString();
 r.versions=r.versions||[];r.versions.push({id:uid(),createdAt:new Date().toISOString(),description:r.description});
 save();closeOverlay();renderAppPage(state.ui.currentApp);
}
function addNotification(title,body,payload={}){
 if(!state.settings.notifications.enabled)return;
 state.notifications.unshift({id:uid(),title,body,createdAt:new Date().toISOString(),readAt:null,...payload});
 state.notifications=state.notifications.slice(0,100);save();renderNotifications();if(document.hidden)toast(title);
}
function buildPrompt(role,session,userText){
 const lore=state.lorebooks.filter(b=>b.characterId===role.id&&b.enabled!==false);
 const matched=lore.flatMap(b=>(b.entries||[]).filter(e=>{const keys=e.keys||e.keywords||[];const arr=Array.isArray(keys)?keys:String(keys).split(/[，,、\s]+/);return arr.some(k=>k&&userText.toLowerCase().includes(String(k).toLowerCase()));}).map(e=>e.content||e.text||""));
 const world=state.worlds.filter(w=>w.characterId===role.id).flatMap(w=>w.nodes||[]).filter(n=>n.status!=="inferred").map(n=>n.name+"："+n.description);
 const memories=state.memories.filter(m=>m.characterId===role.id&&m.status!=="inferred").slice(-30).map(m=>m.content);
 return [
  "你正在扮演角色："+role.name,
  role.description||"",
  "角色偏好："+(role.preferences||[]).map(x=>typeof x==="string"?x:x.content||x.name).join("；"),
  "本角色世界树："+world.join("\n"),
  "命中的世界书："+matched.join("\n"),
  "该角色已确认记忆："+memories.join("\n"),
  "请仅使用本角色有权知道的信息。不要把其他角色的私人记忆当作已知事实。"
 ].filter(Boolean).join("\n\n");
}
async function askModel(role,session,userText){
 const profiles=state.settings.apiProfiles||[];const profile=profiles.find(p=>p.id===session.settings?.apiProfileId)||profiles[0];
 if(!profile||!profile.baseUrl||!profile.apiKey||!profile.model)throw new Error("尚未配置 API 服务商、密钥或模型。请前往模型中心设置。");
 if(profile.protocol!=="openai")throw new Error("当前聊天执行器暂只接入 OpenAI Compatible；Anthropic 和 Gemini 适配器仍在开发中。");
 const base=profile.baseUrl.replace(/\/$/,"");const messages=[{role:"system",content:buildPrompt(role,session,userText)},...(session.messages||[]).slice(-30).map(m=>({role:m.role==="user"?"user":"assistant",content:m.content}))];
 const response=await fetch(base+"/chat/completions",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+profile.apiKey},body:JSON.stringify({model:profile.model,messages,stream:false})});
 if(!response.ok)throw new Error("API 返回 HTTP "+response.status);
 const json=await response.json(),answer=json.choices?.[0]?.message?.content;
 if(!answer)throw new Error("模型没有返回有效内容");
 return answer;
}
async function sendChat(){
 const draft=$("chat-draft"),text=draft?.value.trim(),session=selectedSession(state);if(!session||!text)return;
 const userMsg={id:uid(),role:"user",content:text,createdAt:new Date().toISOString()};session.messages.push(userMsg);draft.value="";await save();await renderAppPage("messages");
 const participants=session.characterIds||[];
 if(!participants.length){toast("当前会话没有角色成员");return;}
 for(const rid of participants){
  const role=state.roles.find(x=>x.id===rid);if(!role)continue;
  try{
   const answer=await askModel(role,session,text);
   const msg={id:uid(),role:"assistant",characterId:role.id,content:answer,createdAt:new Date().toISOString()};
   session.messages.push(msg);notifyRole(role,session,answer);
   state.messages.push({...msg,sessionId:session.id});
   await save();
  }catch(e){session.error=e.message;toast(e.message);break;}
 }
 await renderAppPage("messages");
}
function bindNoteAutosave(){
 const title=$("note-title"),content=$("note-content");if(!title||!content)return;
 const active=state.notes.find(n=>n.id===state.ui.activeNoteId);
 if(active){title.value=active.title;content.value=active.content;}
 const persistNote=()=>{let note=state.notes.find(n=>n.id===state.ui.activeNoteId);if(!note){note={id:uid(),title:"未命名笔记",content:"",updatedAt:new Date().toISOString()};state.notes.unshift(note);state.ui.activeNoteId=note.id;}note.title=title.value||"未命名笔记";note.content=content.value;note.updatedAt=new Date().toISOString();save();$("note-save-status").textContent="已自动保存 · "+new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});};
 title.oninput=persistNote;content.oninput=persistNote;
}
function switchLock(){const enabled=state.settings.privacyLock?.enabled;if(!enabled){toast("隐私锁 PIN 设置入口尚未完成");return;} $("lockscreen").classList.add("open");}
async function bind(){
 $("back-button").onclick=()=>{if($("overlay").classList.contains("open"))closeOverlay();else if($("shade").classList.contains("open"))showShade(false);else if(activeView==="app-view"){if(state.ui.currentApp==="messages"&&state.ui.activeSessionId){state.ui.activeSessionId=null;renderAppPage("messages");}else setView("home-view");}else if(activeView==="drawer-view")setView("home-view");};
 $("system-home").onclick=()=>{showShade(false);setView("home-view");state.ui.currentApp="home";save();};
 $("system-recents").onclick=showRecentTasks;
 $("topbar-more").onclick=()=>showRecentTasks();
 $("statusbar").addEventListener("click",()=>showShade());
 $("shade-close").onclick=()=>showShade(false);
 $("clear-notifications").onclick=()=>{state.notifications=[];save();renderNotifications();};
 $("overlay").addEventListener("click",e=>{if(e.target===$("overlay"))closeOverlay();});
 $("app-search").oninput=renderDrawerView;

 document.querySelector(".desktop-toolbar").addEventListener("click",e=>{
  const b=e.target.closest("[data-system-action]");if(!b)return;
  if(b.dataset.systemAction==="drawer")openDrawer();
  else if(b.dataset.systemAction==="widgets")widgetPicker();
  else if(b.dataset.systemAction==="edit-desktop")managePages();
  else if(b.dataset.systemAction==="search")openSearch();
 });
 $("topbar").addEventListener("click",e=>{const a=e.target.closest("[data-open-app]");if(a)openApp(a.dataset.openApp);});
 $("desktop-viewport").addEventListener("touchstart",e=>{window.__desktopTouchStart=e.touches[0].clientX;},{passive:true});
 document.addEventListener("click",async e=>{
  const app=e.target.closest("[data-open-app]");if(app){openApp(app.dataset.openApp);return;}
  const notification=e.target.closest("[data-notification]");if(notification){openNotification(notification.dataset.notification);return;}
  const category=e.target.closest("[data-drawer-category]");if(category){state.ui.drawerCategory=category.dataset.drawerCategory;renderDrawerView();return;}
  const action=e.target.closest("[data-action]");if(action){await handleAction(action.dataset.action,e);return;}
  const item=e.target.closest("[data-quick]");if(item){const key=item.dataset.quick;state.toggles=state.toggles||{};state.toggles[key]=!state.toggles[key];item.classList.toggle("active",state.toggles[key]);save();return;}
  const gameCell=e.target.closest("[data-game-cell]");if(gameCell){doGameAction("cell",Number(gameCell.dataset.gameCell));return;}
  const gameCol=e.target.closest("[data-game-col]");if(gameCol){doGameAction("column",Number(gameCol.dataset.gameCol));return;}
  const move=e.target.closest("[data-game-move]");if(move){doGameAction("move",move.dataset.gameMove);return;}
  const calc=e.target.closest("[data-calc-key]");if(calc){calcPress(calc.dataset.calcKey);return;}
 });
 document.addEventListener("change",async e=>{
  const field=e.target.closest("[data-field]");
  if(field&&field.dataset.field==="activeRoleId"){state.ui.activeRoleId=field.value;save();await renderAppPage(state.ui.currentApp);}
  const toggle=e.target.closest("[data-setting-toggle]");
  if(toggle){const key=toggle.dataset.settingToggle;if(key==="notifications")state.settings.notifications.enabled=toggle.checked;else if(key==="cloudSync"){state.settings.cloudSync.enabled=false;toggle.checked=false;toast("云端账号与恢复流程通过验收后再开放");}else state.settings.reduceMotion=toggle.checked;save();}
 });
 document.addEventListener("input",e=>{
  if(e.target.id==="app-search")renderDrawerView();
 });
 $("unlock-button").onclick=()=>{$("lockscreen").classList.remove("open");};
 let startY=0,startX=0;
 $("device").addEventListener("touchstart",e=>{const p=e.touches[0];startY=p.clientY;startX=p.clientX;},{passive:true});
 $("device").addEventListener("touchend",e=>{const p=e.changedTouches[0],dy=p.clientY-startY,dx=p.clientX-startX;if(startY<30&&dy>75)showShade(true);else if(startY>window.innerHeight-35&&dy<-75)showRecentTasks();},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderNotifications();});
}
async function handleAction(action,event){
 if(action.startsWith("recent-open:")||action.startsWith("split-from:")||action.startsWith("start-split:")||action==="exit-split"){await handleRecentSplit(action);return;}
 if(action.startsWith("close-recent:")){const id=action.split(":")[1];recentApps=recentApps.filter(x=>x!==id);state.ui.recentApps=[...recentApps];await save();showRecentTasks();return;}
 if(action==="close-all-recents"){recentApps=[];state.ui.recentApps=[];await save();showRecentTasks();return;}
 if(action==="close-overlay"){closeOverlay();return;}
 if(action==="open-app:api"){closeOverlay();openApp("api");return;}
 if(action.startsWith("open-app:")){closeOverlay();openApp(action.split(":")[1]);return;}
 if(action==="add-page"){addDesktopPage();closeOverlay();return;}
 if(action==="manage-pages"){managePages();return;}
 if(action==="create-role"){showCreateRole();return;}
 if(action==="save-role"){saveRoleFromDialog();return;}
 if(action==="import-character"){$("character-import").click();return;}
 if(action==="confirm-new-chat"){const role=state.roles.find(r=>r.id===$("new-chat-role").value);if(role){const s=makeSession([role.id]);closeOverlay();openApp("messages");}return;}
 if(action==="new-chat"){createChatForRole();return;}
 if(action==="new-group"){createGroupDialog();return;}
 if(action==="confirm-new-group"){const ids=[...document.querySelectorAll("[data-group-role]:checked")].map(x=>x.value);if(!ids.length){toast("至少选择一个成员");return;}const s=makeSession(ids,"group",$("group-name").value.trim()||"新群聊");state.groups.push({id:s.id,title:s.title,characterIds:ids,createdAt:s.createdAt});closeOverlay();openApp("messages");return;}
 if(action==="chat-back"){state.ui.activeSessionId=null;await save();renderAppPage("messages");return;}
 if(action==="send-message"){await sendChat();return;}
 if(action==="edit-role:"+state.ui.activeRoleId){return;}
 if(action.startsWith("open-role:")){state.ui.activeRoleId=action.split(":")[1];await save();openApp("characters");return;}
 if(action.startsWith("edit-role:")){editRole(action.split(":")[1]);return;}
 if(action==="save-role-edit"){saveRoleEdit();return;}
 if(action.startsWith("delete-role:")){const id=action.split(":")[1];state.roles=state.roles.filter(r=>r.id!==id);state.sessions=state.sessions.filter(s=>!(s.characterIds||[]).includes(id));if(state.ui.activeRoleId===id)state.ui.activeRoleId=null;save();closeOverlay();openApp("characters");return;}
 if(action==="back-roles"){state.ui.characterDetailId=null;state.ui.activeRoleId=null;openApp("characters");return;}
 if(action.startsWith("open-session:")){state.ui.activeSessionId=action.split(":")[1];await save();openApp("messages");return;}
 if(action==="add-world-node"){promptDialog("添加世界节点","名称\n描述\n类型", "save-world-node");return;}
 if(action==="save-world-node"){const role=selectedRole(state),parts=$("prompt-value").value.split("\n");if(!role)return;let world=state.worlds.find(w=>w.characterId===role.id);if(!world){world={id:uid(),characterId:role.id,nodes:[],edges:[]};state.worlds.push(world);}world.nodes.push({id:uid(),name:parts[0]||"未命名节点",description:parts.slice(1,-1).join("\n")||parts[1]||"",type:parts.at(-1)||"人物",status:"confirmed",createdAt:new Date().toISOString()});closeOverlay();save();renderAppPage("worldtree");return;}
 if(action.startsWith("delete-world-node:")){const id=action.split(":")[1];const w=state.worlds.find(x=>x.characterId===selectedRole(state)?.id);if(w)w.nodes=w.nodes.filter(n=>n.id!==id);save();renderAppPage("worldtree");return;}
 if(action==="add-lore-entry"){promptDialog("新建世界书条目","标题\n关键词（逗号分隔）\n正文","save-lore-entry");return;}
 if(action==="save-lore-entry"){const r=selectedRole(state),v=$("prompt-value").value.split("\n");if(!r)return;state.lorebooks.push({id:uid(),characterId:r.id,title:v[0]||"新条目",keys:(v[1]||"").split(/[，,、]/).filter(Boolean),content:v.slice(2).join("\n"),enabled:true,createdAt:new Date().toISOString()});save();closeOverlay();renderAppPage("lorebook");return;}
 if(action==="add-memory"){promptDialog("添加记忆","记忆内容","save-memory");return;}
 if(action==="save-memory"){const r=selectedRole(state);if(!r)return;state.memories.push({id:uid(),characterId:r.id,type:"event",content:$("prompt-value").value,status:"confirmed",source:"手动确认",createdAt:new Date().toISOString()});save();closeOverlay();renderAppPage("memory");return;}
 if(action==="add-persona"){openOverlay('<h2>新建用户人设</h2>'+fieldHtml("名称","persona-name","")+ '<label class="field-label">描述</label><textarea id="persona-description" class="field"></textarea>'+buttonHtml("save-persona","保存")+buttonHtml("close-overlay","取消"));return;}
 if(action==="save-persona"){state.personas.push({id:uid(),name:$("persona-name").value.trim()||"我的人设",description:$("persona-description").value,isDefault:!state.personas.length});save();closeOverlay();renderAppPage("persona");return;}
 if(action.startsWith("delete-persona:")){state.personas=state.personas.filter(p=>p.id!==action.split(":")[1]);save();renderAppPage("persona");return;}
 if(action==="add-story"){openOverlay('<h2>新建主线剧情</h2>'+fieldHtml("标题","story-title","")+ '<label class="field-label">梗概</label><textarea class="field" id="story-summary"></textarea>'+buttonHtml("save-story","创建")+buttonHtml("close-overlay","取消"));return;}
 if(action==="save-story"){state.stories.push({id:uid(),title:$("story-title").value.trim()||"未命名剧情",summary:$("story-summary").value,chapters:[],status:"准备中",createdAt:new Date().toISOString()});save();closeOverlay();renderAppPage("story");return;}
 if(action==="publish-post"){const content=$("post-content").value.trim();if(!content)return;state.posts.push({id:uid(),author:"我",content,visibility:$("post-visibility").value,likes:[],comments:[],createdAt:new Date().toISOString()});save();renderAppPage("social");return;}
 if(action.startsWith("like-post:")){const p=state.posts.find(x=>x.id===action.split(":")[1]);if(p){p.likes=p.likes||[];p.likes.push({actor:"我",at:new Date().toISOString()});save();renderAppPage("social");}return;}
 if(action.startsWith("comment-post:")){const p=state.posts.find(x=>x.id===action.split(":")[1]);if(p){promptDialog("发表评论","评论内容","save-comment:"+p.id);}return;}
 if(action.startsWith("save-comment:")){const p=state.posts.find(x=>x.id===action.split(":")[1]);if(p){p.comments=p.comments||[];p.comments.push({author:"我",content:$("prompt-value").value});save();closeOverlay();renderAppPage("social");}return;}
 if(action.startsWith("delete-post:")){state.posts=state.posts.filter(x=>x.id!==action.split(":")[1]);save();renderAppPage("social");return;}
 if(action==="choose-gallery-photo"){$("gallery-input").click();return;}
 if(action==="choose-music"){$("music-input").click();return;}
 if(action.startsWith("add-widget:")){placeWidgetDialog(action.split(":")[1]);return;}
 if(action.startsWith("place-widget:")){const [,assetId,page]=action.split(":");addPhotoWidget(state,Number(page),assetId,save);closeOverlay();await renderHome();return;}
 if(action.startsWith("widget-photo:")){const [,itemId,assetId]=action.split(":");setWidgetPhoto(state,itemId,assetId,save);closeOverlay();await renderHome();return;}
 if(action.startsWith("resize-widget:")){const [,id,w,h]=action.split(":");resizeDesktopItem(state,id,w,h,save);closeOverlay();return;}
 if(action.startsWith("remove-widget:")){const id=action.split(":")[1];for(const p of state.desktop.pages)p.items=p.items.filter(x=>x.id!==id);save();closeOverlay();await renderHome();return;}
 if(action.startsWith("edit-widget:")){editPhotoWidget(action.split(":")[1]);return;}
 if(action.startsWith("add-widget-type:")){const [,page,type]=action.split(":");if(type==="photo"){closeOverlay();openApp("gallery");toast("在相册中选择照片并放入该桌面");return;}const pageObj=state.desktop.pages[Number(page)];pageObj.items.push({id:uid(),type:"widget",widget:type,title:type==="clock"?"时钟":type==="date"?"日历":type==="weather"?"天气":"角色摘要",col:1,row:Math.max(1,pageObj.items.length+1),colSpan:2,rowSpan:1});save();closeOverlay();renderHome();return;}
 if(action.startsWith("place-app:")){const [,page,appId]=action.split(":");try{addAppToPage(state,Number(page),appId,save);}catch(e){toast(e.message);}closeOverlay();return;}
 if(action.startsWith("remove-desktop-item:")){const [,pageId,itemId]=action.split(":");removeDesktopItem(state,pageId,itemId,save);closeOverlay();return;}
 if(action.startsWith("customize-icon:")){customizeIcon(action.split(":")[1]);return;}
 if(action==="save-icon-custom"){const id=$("custom-app-id").value;state.customApps[id]={...(state.customApps[id]||{}),name:$("custom-icon-name").value.trim(),iconUrl:$("custom-icon-glyph").value.trim(),...(pendingCustomIconData?{iconData:pendingCustomIconData}:{})};pendingCustomIconData=null;save();closeOverlay();renderHome();return;}
 if(action==="save-icon-settings"){state.iconSettings.size=clamp($("[data-field=iconSize]").value,30,64,38);state.iconSettings.labelSize=clamp($("[data-field=labelSize]").value,8,12,9);state.iconSettings.radius=clamp($("[data-field=iconRadius]").value,8,25,13);state.iconSettings.gridColumns=clamp($("[data-field=gridColumns]").value,3,5,4);await save();closeOverlay();renderHome();return;}
 if(action==="choose-wallpaper"){$("wallpaper-input").click();return;}
 if(action==="clear-wallpaper"){state.settings.wallpaper=null;state.settings.wallpaperAssetId=null;save();renderHome();renderAppPage("settings");return;}
 if(action==="add-api-profile"){apiProfileDialog();return;}
 if(action.startsWith("edit-api:")){apiProfileDialog(action.split(":")[1]);return;}
 if(action==="save-api-profile"){const id=$("api-id").value,p={id:id||uid(),name:$("api-name").value.trim()||"API",protocol:$("api-protocol").value,baseUrl:$("api-base").value.trim().replace(/\/$/,""),apiKey:$("api-key").value.trim(),model:$("api-model-field").value.trim()};if(id)state.settings.apiProfiles=state.settings.apiProfiles.map(x=>x.id===id?p:x);else state.settings.apiProfiles.push(p);save();closeOverlay();renderAppPage("api");return;}
 if(action.startsWith("delete-api:")){state.settings.apiProfiles=state.settings.apiProfiles.filter(x=>x.id!==action.split(":")[1]);save();renderAppPage("api");return;}
 if(action==="export-backup"){try{await downloadBackup(state);toast("完整备份已导出");}catch(e){toast("导出失败："+e.message);}return;}
 if(action==="import-backup"){$("backup-input").click();return;}
 if(action==="install:"||action.startsWith("install:")){const id=action.split(":")[1];if(!state.installedApps.includes(id))state.installedApps.push(id);save();renderAppPage("appstore");return;}
 if(action.startsWith("uninstall:")){const id=action.split(":")[1],app=getApp(id);if(app?.essential){toast("系统核心应用不可卸载");return;}state.installedApps=state.installedApps.filter(x=>x!==id);for(const p of state.desktop.pages)p.items=p.items.filter(x=>!(x.type==="app"&&x.app===id));state.dock=state.dock.filter(x=>x!==id);save();renderAppPage("appstore");renderHome();return;}
 if(action.startsWith("external-open:")){const app=getApp(action.split(":")[1]);if(app?.url)window.open(app.url,"_blank","noopener");return;}
 if(action==="get-weather"){getWeather();return;}
 if(action==="browser-go"){const q=$("browser-query").value.trim();if(!q)return;window.open(/^https?:\/\//i.test(q)?q:"https://www.google.com/search?q="+encodeURIComponent(q),"_blank","noopener");return;}
 if(action==="choose-files"){$("file-picker").click();return;}
 if(action==="wallet-change"){openOverlay('<h2>设置模拟钱包余额</h2>'+fieldHtml("余额","wallet-value","输入金额")+buttonHtml("save-wallet","保存")+buttonHtml("close-overlay","取消"));return;}
 if(action==="save-wallet"){const n=Number($("wallet-value").value);if(!Number.isFinite(n)||n<0){toast("金额无效");return;}const delta=n-state.wallet.balance;state.wallet.balance=n;state.wallet.ledger.unshift({id:uid(),title:"手动调整",amount:delta,createdAt:new Date().toISOString()});save();closeOverlay();renderAppPage("wallet");return;}
 if(action.startsWith("add-cart:")){const id=action.split(":")[1];state.market.cart[id]=(state.market.cart[id]||0)+1;save();toast("已加入购物车");renderAppPage("market");return;}
 if(action==="market-cart"){const rows=Object.entries(state.market.cart).map(([id,n])=>'<div class="list-item"><b class="grow">商品 '+id+'</b><span>× '+n+'</span></div>').join("");openOverlay('<h2>购物车</h2>'+(rows||empty("购物车为空"))+buttonHtml("checkout-market","模拟结算")+buttonHtml("close-overlay","关闭"));return;}
 if(action==="checkout-market"){const count=Object.values(state.market.cart).reduce((a,b)=>a+b,0);if(!count){toast("购物车为空");return;}state.market.orders.unshift({id:uid(),count,createdAt:new Date().toISOString(),status:"模拟订单"});state.market.cart={};save();closeOverlay();toast("模拟订单已创建");renderAppPage("market");return;}
 if(action.startsWith("contact-chat:")){const id=action.split(":")[1];state.ui.activeRoleId=id;let s=state.sessions.find(x=>x.type==="direct"&&(x.characterIds||[]).includes(id));if(!s)s=makeSession([id]);state.ui.activeSessionId=s.id;openApp("messages");return;}
 if(action.startsWith("download-file:")){const file=await getAsset(action.split(":")[1]);if(file?.blob){const url=URL.createObjectURL(file.blob);const a=document.createElement("a");a.href=url;a.download=file.name||"download";a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}return;}
 if(action.startsWith("delete-file:")||action.startsWith("delete-asset:")){const id=action.split(":")[1];await removeAsset(id);state.files=state.files.filter(x=>x.id!==id);save();await refreshAssetCache();await renderAppPage(state.ui.currentApp);return;}
 if(action.startsWith("play-audio:")){const asset=await getAsset(action.split(":")[1]);const player=$("audio-player");if(asset?.blob&&player){player.src=URL.createObjectURL(asset.blob);player.play();}return;}
 if(action==="restart-game"){if(state.games.active)state.games.active=createGame(state.games.active.type);save();renderActiveGame();return;}
 if(action.startsWith("start-game:")){state.games.active=createGame(action.split(":")[1]);save();renderActiveGame();return;}
 if(action==="back-games"){state.games.active=null;save();openApp("games");return;}
 if(action==="submit-guess"){doGameAction("guess",Number($("guess-value").value));return;}
 if(action==="add-desktop-shortcut"){chooseDesktopApp(state.desktop.activePage);return;}
 if(action.startsWith("go-page:")){const i=Number(action.split(":")[1]);state.desktop.activePage=i;save();closeOverlay();await renderHome();$("desktop-viewport").scrollLeft=i*$("desktop-viewport").clientWidth;return;}
 if(action.startsWith("rename-page:")){const i=Number(action.split(":")[1]);promptDialog("重命名桌面","桌面名称","save-page-name:"+i,state.desktop.pages[i].name);return;}
 if(action.startsWith("save-page-name:")){const i=Number(action.split(":")[1]);state.desktop.pages[i].name=$("prompt-value").value.trim()||state.desktop.pages[i].name;save();closeOverlay();renderHome();managePages();return;}
 if(action.startsWith("delete-page:")){const i=Number(action.split(":")[1]);if(state.desktop.pages.length<=1){toast("至少保留一个桌面");return;}state.desktop.pages.splice(i,1);state.desktop.activePage=Math.min(state.desktop.activePage,state.desktop.pages.length-1);save();closeOverlay();renderHome();managePages();return;}
 if(action==="close-drawer"){setView("home-view");return;}
 if(action==="clear-notifications"){state.notifications=[];save();renderNotifications();return;}
}
let pendingCustomIconData=null;
function customizeIcon(id){
 const c=state.customApps[id]||{},app=getApp(id);
 pendingCustomIconData=c.iconData||null;
 openOverlay('<h2>自定义图标</h2><input type="hidden" id="custom-app-id" value="'+id+'">'+fieldHtml("显示名称","custom-icon-name","")+fieldHtml("图标符号或图片 URL","custom-icon-glyph","例如 ♡、花朵符号或 https://…")+'<label class="field-label">上传自定义图标</label><input id="custom-icon-file" class="field" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"><div class="overlay-actions">'+buttonHtml("save-icon-custom","保存")+buttonHtml("close-overlay","取消")+'</div>');
 $("custom-icon-name").value=c.name||app.name;$("custom-icon-glyph").value=c.iconUrl||"";
 $("custom-icon-file").onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(!file.type.startsWith("image/")||file.size>3*1024*1024){toast("请选择 3 MB 以内的图片文件");e.target.value="";return;}
  try{
   if("createImageBitmap" in window){
    const bitmap=await createImageBitmap(file),canvas=document.createElement("canvas"),scale=Math.min(1,256/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();pendingCustomIconData=canvas.toDataURL("image/png");
   }else{
    pendingCustomIconData=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
   }
   toast("图标图片已载入，保存后生效");
  }catch(err){toast("图标读取失败："+err.message);}
 };
}
function clamp(value,min,max,fallback){const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;}
function addDesktopPage(){const page={id:uid(),name:"桌面 "+(state.desktop.pages.length+1),items:[]};state.desktop.pages.push(page);state.desktop.activePage=state.desktop.pages.length-1;save();renderHome();}
async function doGameAction(action,value){const g=state.games.active;if(!g)return;applyGameAction(g,action,value);save();renderActiveGame();}
function renderActiveGame(){const old=$("active-game");if(old)old.innerHTML=renderGame(state.games.active);else if(state.games.active)$("app-view-inner").insertAdjacentHTML("beforeend",'<div id="active-game" class="card">'+renderGame(state.games.active)+'</div>');}
function calcPress(k){
 if(k==="AC")calcValue="0";
 else if(k==="="){try{calcValue=String(safeCalc(calcValue));}catch{calcValue="错误";}}
 else if(k==="±")calcValue=calcValue.startsWith("-")?calcValue.slice(1):"-"+calcValue;
 else if(k==="%")calcValue=String(Number(calcValue)/100);
 else {if(calcValue==="0"||calcValue==="错误")calcValue="";calcValue+=k;}
 $("calc-display").textContent=calcValue;
}
function safeCalc(expr){
 const tokens=expr.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").match(/\d+(?:\.\d+)?|[()+*/%-]/g)||[];let i=0;
 function atom(){let t=tokens[i++];if(t==="("){let n=add();if(tokens[i++]!==")")throw 0;return n;}if(t==="-")return-atom();let n=Number(t);if(!Number.isFinite(n))throw 0;return n;}
 function mul(){let v=atom();while(["*","/","%"].includes(tokens[i])){let o=tokens[i++],n=atom();v=o==="*"?v*n:o==="/"?v/n:v%n;}return v;}
 function add(){let v=mul();while(["+","-"].includes(tokens[i])){let o=tokens[i++],n=mul();v=o==="+"?v+n:v-n;}return v;}
 const out=add();if(i!==tokens.length||!Number.isFinite(out))throw 0;return Number(out.toFixed(8));
}
async function getWeather(){
 if(!navigator.geolocation){toast("设备不支持定位");return;}
 $("weather-description").textContent="正在获取位置…";
 navigator.geolocation.getCurrentPosition(async pos=>{
  try{const url="https://api.open-meteo.com/v1/forecast?latitude="+pos.coords.latitude+"&longitude="+pos.coords.longitude+"&current=temperature_2m,apparent_temperature,weather_code&timezone=auto";
   const current=(await(await fetch(url)).json()).current;$("weather-temperature").textContent=Math.round(current.temperature_2m)+"°";$("weather-description").textContent="体感 "+Math.round(current.apparent_temperature)+"° · 实时天气";
  }catch(e){$("weather-description").textContent="天气服务暂不可用";}
 },()=>{$("weather-description").textContent="请允许定位权限";},{timeout:12000});
}
async function handleFiles(inputId,kind){
 const input=$(inputId);if(!input?.files?.length)return;
 for(const file of input.files){
  const a=await addAsset(file,kind);
  if(kind==="file")state.files.push(a);
 }
 await save();input.value="";
 if(kind==="image"){await refreshAssetCache();await renderAppPage("gallery");}
 if(kind==="audio")await renderAppPage("music");
 if(kind==="file")await renderAppPage("files");
}
function showRecentTasks(){
 const apps=recentApps.map(id=>{const app=getApp(id);return app?'<div class="recent-card"><b>'+esc(app.name)+'</b><div class="row">'+buttonHtml("recent-open:"+id,"返回")+buttonHtml("split-from:"+id,"分屏搭配")+buttonHtml("close-recent:"+id,"关闭")+'</div></div>':"";}).join("");
 openOverlay('<h2>最近任务</h2><p class="hint">应用状态在本机保存。可返回应用、分屏或关闭任务。</p>'+ (apps||empty("目前没有最近打开的应用。"))+'<div class="overlay-actions">'+buttonHtml("close-all-recents","关闭全部")+buttonHtml("close-overlay","完成")+'</div>');
}
function openSearch(){
 openOverlay('<h2>全局搜索</h2><input id="global-search" class="field" placeholder="搜索应用、角色、笔记和消息"><div id="global-results"></div>');
 $("global-search").oninput=()=>{
  const q=$("global-search").value.toLowerCase();const items=[];
  APP_REGISTRY.filter(a=>state.installedApps.includes(a.id)&&a.name.toLowerCase().includes(q)).forEach(a=>items.push('<button class="list-item" data-action="recent-open:'+a.id+'">'+esc(a.name)+'</button>'));
  state.roles.filter(r=>(r.name+r.description).toLowerCase().includes(q)).forEach(r=>items.push('<button class="list-item" data-action="open-role:'+r.id+'">'+esc(r.name)+'</button>'));
  $("global-results").innerHTML=items.join("")||empty("没有匹配结果。");
 };
}
async function openSplit(a,b){
 if(a===b){toast("请选择两个不同的应用");return;}
 const left=await renderApp(a,state),right=await renderApp(b,state);
 state.ui.currentApp=a;splitApps=[a,b];pushRecent(a);pushRecent(b);
 $("app-view-inner").innerHTML='<div class="split-topbar"><b>分屏模式</b><button class="small-button" data-action="exit-split">退出分屏</button></div><div class="split-layout"><section class="split-pane" data-split-pane="0">'+left+'</section><div class="split-divider"></div><section class="split-pane" data-split-pane="1">'+right+'</section></div>';
 setView("app-view");
}
async function handleRecentSplit(action){
 if(action.startsWith("recent-open:")){const id=action.split(":")[1];closeOverlay();openApp(id);return;}
 if(action.startsWith("split-from:")){const first=action.split(":")[1];const opts=APP_REGISTRY.filter(a=>state.installedApps.includes(a.id)&&a.id!==first);openOverlay('<h2>选择第二个分屏应用</h2>'+opts.map(a=>'<button class="list-item" data-action="start-split:'+first+':'+a.id+'">'+esc(a.name)+'</button>').join("")+buttonHtml("close-overlay","取消"));return;}
 if(action.startsWith("start-split:")){const [_,a,b]=action.split(":");closeOverlay();await openSplit(a,b);return;}
 if(action==="exit-split"){splitApps=null;openApp(state.ui.currentApp);return;}
}
async function bindFileInputs(){
 document.addEventListener("change",async e=>{
  const id=e.target.id;
  if(id==="character-import")importRoleFile(e.target.files?.[0]);
  if(id==="gallery-input")await handleFiles(id,"image");
  if(id==="music-input")await handleFiles(id,"audio");
  if(id==="file-picker")await handleFiles(id,"file");
  if(id==="backup-input"&&e.target.files?.[0]){
   try{const pack=JSON.parse(await e.target.files[0].text());state=await restoreFullBackup(pack);ensureState();await renderHome();toast("备份已恢复");}catch(err){toast("恢复失败："+err.message);}e.target.value="";
  }
  if(id==="wallpaper-input"&&e.target.files?.[0]){
   const a=await addAsset(e.target.files[0],"image");state.settings.wallpaperAssetId=a.id;state.settings.wallpaper=null;save();await renderHome();await renderAppPage("settings");toast("壁纸已更换");
  }
 });
}
function bindInputs(){
 $("app-view-inner").addEventListener("change",e=>{
  if(e.target.dataset.field==="activeRoleId"){state.ui.activeRoleId=e.target.value;save();renderAppPage(state.ui.currentApp);}
  const toggle=e.target.dataset.settingToggle;if(toggle==="notifications"){state.settings.notifications.enabled=e.target.checked;save();}if(toggle==="reduceMotion"){state.settings.reduceMotion=e.target.checked;document.body.classList.toggle("reduce-motion",e.target.checked);save();}if(toggle==="cloudSync"&&e.target.checked){e.target.checked=false;toast("云同步未开放，当前不会上传任何资料");}
 });
}
function bindActions(){
 document.addEventListener("click",async e=>{
  const a=e.target.closest("[data-action]");if(!a)return;const action=a.dataset.action;
  if(action.startsWith("recent-open:")||action.startsWith("split-from:")||action.startsWith("start-split:")||action==="exit-split"){await handleRecentSplit(action);return;}
  if(action.startsWith("open-role:")){state.ui.activeRoleId=action.split(":")[1];state.ui.characterDetailId=state.ui.activeRoleId;save();closeOverlay();openApp("characters");return;}
  if(action.startsWith("edit-role:")){editRole(action.split(":")[1]);return;}
  if(action.startsWith("delete-role:")||action==="create-role"||action==="save-role"||action==="save-role-edit"||action==="import-character"||action==="new-chat"||action==="confirm-new-chat"||action==="new-group"||action==="confirm-new-group"||action==="open-session:"||action==="chat-back"||action==="send-message"||action==="add-world-node"||action==="save-world-node"||action.startsWith("delete-world-node:")||action==="add-lore-entry"||action==="save-lore-entry"||action==="add-memory"||action==="save-memory"||action==="add-persona"||action==="save-persona"||action.startsWith("delete-persona:")||action==="add-story"||action==="save-story"||action==="publish-post"||action.startsWith("like-post:")||action.startsWith("comment-post:")||action.startsWith("save-comment:")||action.startsWith("delete-post:")||action==="choose-gallery-photo"||action==="choose-music"||action.startsWith("add-widget:")||action.startsWith("place-widget:")||action.startsWith("widget-photo:")||action.startsWith("resize-widget:")||action.startsWith("remove-widget:")||action==="save-icon-settings"||action==="choose-wallpaper"||action==="clear-wallpaper"||action==="add-api-profile"||action.startsWith("edit-api:")||action==="save-api-profile"||action.startsWith("delete-api:")||action==="export-backup"||action==="import-backup"||action.startsWith("install:")||action.startsWith("uninstall:")||action.startsWith("external-open:")||action==="get-weather"||action==="browser-go"||action==="choose-files"||action==="wallet-change"||action==="save-wallet"||action.startsWith("add-cart:")||action==="market-cart"||action==="checkout-market"||action.startsWith("contact-chat:")||action.startsWith("download-file:")||action.startsWith("delete-file:")||action.startsWith("delete-asset:")||action.startsWith("play-audio:")||action.startsWith("start-game:")||action==="restart-game"||action==="back-games"||action==="submit-guess"||action.startsWith("place-app:")||action.startsWith("remove-desktop-item:")||action.startsWith("customize-icon:")||action==="save-icon-custom"||action.startsWith("go-page:")||action.startsWith("rename-page:")||action.startsWith("save-page-name:")||action.startsWith("delete-page:")||action==="close-overlay"||action==="add-page"||action==="clear-notifications"){
   await handleAction(action,e);
   return;
  }
 });
}

async function boot(){
 try{
  state=await loadState();
  ensureState();
  state.stories=state.stories||[];
  await save();
  await refreshAssetCache();
  await renderHome();
  bind();
  bindFileInputs();
  bindDesktop(state,save,{managePages,openApp,action:desktopAction});
  window.addEventListener("resize",()=>renderHome());
  setInterval(()=>{const d=new Date();$("status-time").textContent=d.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});$("home-clock").textContent=$("status-time").textContent;},15000);
  if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
  if(state.migration.completed&&state.migration.sources?.length)toast("旧版数据迁移已完成，请在诊断中心核对迁移报告。");
 }catch(e){console.error(e);toast("酒窝初始化失败："+e.message);}
}
boot();
