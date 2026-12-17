import { APP_REGISTRY, getApp } from "./registry.js";
import { assetUrl, listAssets } from "./store.js";

let appOpen = () => {};
let desktopAction = () => {};
let contextAnchor = null;
let longPressTimer = null;
let activePointer = null;
let longPressed = false;
let photoAssets = [];

const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function reflowPage(page) {
  const occupied = new Set();
  const fits = (col,row,cols,rows) => {
    if(col<1||col+cols>5||row<1)return false;
    for(let y=row;y<row+rows;y++)for(let x=col;x<col+cols;x++)if(occupied.has(y+":"+x))return false;
    return true;
  };
  for(const item of page.items){
    const cols=Math.max(1,Math.min(4,Number(item.colSpan)||1));
    const rows=Math.max(1,Math.min(5,Number(item.rowSpan)||1));
    let col=Math.max(1,Math.min(4-cols+1,Number(item.col)||1));
    let row=Math.max(1,Number(item.row)||1);
    if(!fits(col,row,cols,rows)){
      let found=false;
      for(let y=1;y<80&&!found;y++)for(let x=1;x<=5-cols;x++)if(fits(x,y,cols,rows)){col=x;row=y;found=true;break;}
    }
    item.col=col;item.row=row;item.colSpan=cols;item.rowSpan=rows;
    for(let y=row;y<row+rows;y++)for(let x=col;x<col+cols;x++)occupied.add(y+":"+x);
  }
}
function ensureDesktop(state) {
  if (!state.desktop || !Array.isArray(state.desktop.pages)) state.desktop = { activePage:0, pages:[] };
  if (!state.desktop.pages.length) state.desktop.pages.push({ id:crypto.randomUUID(), name:"主屏", items:[] });
  state.desktop.activePage = Math.max(0, Math.min(state.desktop.pages.length - 1, Number(state.desktop.activePage) || 0));
  for (const page of state.desktop.pages) {
    if (!Array.isArray(page.items)) page.items = [];
    page.items = page.items.filter(item => item && (item.type === "app" || item.type === "widget" || item.type === "folder"));
  }
}
function appTile(item, state) {
  const app = getApp(item.app);
  if (!app || !state.installedApps.includes(app.id)) return "";
  const custom = state.customApps?.[app.id] || {};
  const icon = custom.iconData || custom.iconUrl || app.glyph;
  const size = Number(state.iconSettings?.size || 42);
  const name = custom.name || app.name;
  const style = `--icon-size:${Math.max(30,Math.min(64,size))}px;--icon-radius:${Math.max(8,Math.min(25,Number(state.iconSettings?.radius||15)))}px`;
  const glyph = custom.iconData || custom.iconUrl ? `<img src="${esc(icon)}" alt="">` : esc(icon);
  return `<div class="desktop-item" data-item-id="${esc(item.id)}" data-item-type="app" style="grid-column:${item.col||"auto"} / span ${item.colSpan||1};grid-row:${item.row||"auto"} / span ${item.rowSpan||1}">
    <button class="app-icon" data-open-app="${esc(app.id)}" data-desktop-icon="${esc(app.id)}" style="${style}">
      <span class="icon-art">${glyph}</span><span class="app-label" style="font-size:${Number(state.iconSettings?.labelSize||9)}px">${esc(name)}</span>
    </button>
  </div>`;
}
async function photoWidget(item) {
  const photo = photoAssets.find(a => a.id === item.assetId);
  const url = photo ? await assetUrl(photo.id) : null;
  const col = Math.max(1, Math.min(4, Number(item.colSpan)||2));
  const row = Math.max(1, Math.min(5, Number(item.rowSpan)||2));
  return `<div class="desktop-item widget-item" data-item-id="${esc(item.id)}" data-item-type="widget" style="grid-column:${item.col||"auto"} / span ${col};grid-row:${item.row||"auto"} / span ${row}">
    <button class="desktop-widget photo-widget" data-edit-photo-widget="${esc(item.id)}" aria-label="编辑照片组件">
      ${url ? `<img src="${url}" alt="${esc(photo.name)}"><span class="photo-caption">${esc(item.title||photo.name)}</span>` : `<span class="photo-placeholder"><strong>＋</strong>添加照片组件</span>`}
      <span class="photo-edit">···</span>
    </button>
  </div>`;
}
function genericWidget(item) {
  let content = "";
  if (item.widget === "clock") content = `<div class="widget-info"><small>JIUWO · TIME</small><b class="widget-clock" data-widget-clock>09:41</b><span data-widget-date></span></div>`;
  else if (item.widget === "date") content = `<div class="widget-info"><small>CALENDAR</small><b class="widget-date" data-widget-date-large></b><span>轻触打开日历</span></div>`;
  else if (item.widget === "weather") content = `<div class="widget-info"><small>LOCAL WEATHER</small><b>天气</b><span>轻触查看本地天气</span></div>`;
  else if (item.widget === "roles") content = `<div class="widget-info"><small>MY WORLDS</small><b>${Number(item.count||0)} 个角色</b><span>打开角色中心</span></div>`;
  else content = `<div class="widget-info"><small>JIUWO WIDGET</small><b>${esc(item.title||"小组件")}</b><span>轻触编辑</span></div>`;
  return `<div class="desktop-item widget-item" data-item-id="${esc(item.id)}" data-item-type="widget" style="grid-column:${item.col||"auto"} / span ${item.colSpan||2};grid-row:${item.row||"auto"} / span ${item.rowSpan||1}">
    <button class="desktop-widget" data-open-widget="${esc(item.widget)}" data-widget-id="${esc(item.id)}">${content}</button>
  </div>`;
}
async function renderPage(page,state) {
  const items = [];
  for (const item of page.items) {
    if (item.type === "app") items.push(appTile(item,state));
    else if (item.type === "widget" && item.widget === "photo") items.push(await photoWidget(item));
    else if (item.type === "widget") items.push(genericWidget(item));
  }
  return `<section class="desktop-page" data-page-id="${esc(page.id)}" aria-label="${esc(page.name||"桌面")}">${items.join("")}<button class="desktop-add-tile" data-desktop-add-app style="grid-column:span 1"><span>＋</span><small>添加应用</small></button></section>`;
}
export async function renderDesktop(state,callbacks={}) {
  appOpen = callbacks.openApp || (()=>{});
  desktopAction = callbacks.action || (()=>{});
  ensureDesktop(state);
  photoAssets = await listAssets("image");
  const track = $("desktop-track");
  track.innerHTML = (await Promise.all(state.desktop.pages.map(p=>renderPage(p,state)))).join("");
  const current = state.desktop.activePage;
  $("desktop-viewport").scrollLeft = current * $("desktop-viewport").clientWidth;
  $("desktop-label").textContent = state.desktop.pages[current]?.name || `桌面 ${current+1}`;
  $("page-dots").innerHTML = state.desktop.pages.map((p,i)=>`<button class="page-dot ${i===current?"active":""}" data-go-page="${i}" aria-label="第${i+1}页"></button>`).join("");
  $("dock").innerHTML = (state.dock||[]).filter(id=>state.installedApps.includes(id)).map(id=>{
    const app=getApp(id);if(!app)return "";
    const custom=state.customApps?.[id]||{};
    return `<button class="app-icon" data-open-app="${esc(id)}"><span class="icon-art">${custom.iconData?'<img src="'+esc(custom.iconData)+'" alt="">':esc(custom.iconUrl||app.glyph)}</span><span class="app-label">${esc(custom.name||app.name)}</span></button>`;
  }).join("");
  updateWidgetClocks();
}
function updateWidgetClocks() {
  const d=new Date();
  document.querySelectorAll("[data-widget-clock]").forEach(el=>el.textContent=d.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"}));
  document.querySelectorAll("[data-widget-date]").forEach(el=>el.textContent=d.toLocaleDateString("zh-CN",{month:"long",day:"numeric",weekday:"long"}));
  document.querySelectorAll("[data-widget-date-large]").forEach(el=>el.textContent=d.getDate());
}
export function setActivePage(state,index,save) {
  const i=Math.max(0,Math.min(state.desktop.pages.length-1,index));
  state.desktop.activePage=i;
  $("desktop-viewport").scrollTo({left:i*$("desktop-viewport").clientWidth,behavior:"smooth"});
  $("desktop-label").textContent=state.desktop.pages[i]?.name||`桌面 ${i+1}`;
  $("page-dots").querySelectorAll("button").forEach((b,n)=>b.classList.toggle("active",n===i));
  save();
}
export function addDesktopPage(state,save) {
  const page={id:crypto.randomUUID(),name:`桌面 ${state.desktop.pages.length+1}`,items:[]};
  state.desktop.pages.push(page);
  state.desktop.activePage=state.desktop.pages.length-1;
  save();renderDesktop(state,{openApp:appOpen,action:desktopAction});
}
export function addPhotoWidget(state,pageIndex,assetId,save) {
  const page=state.desktop.pages[pageIndex];
  if(!page)throw new Error("桌面分页不存在");
  const count=page.items.filter(x=>x.type==="widget"&&x.widget==="photo").length;
  page.items.push({id:crypto.randomUUID(),type:"widget",widget:"photo",assetId:assetId||null,title:"",col:count%2?3:1,row:Math.max(1,Math.ceil((page.items.length+1)/4)),colSpan:2,rowSpan:2,fit:"cover",frame:"rounded"});
  reflowPage(page);save();renderDesktop(state,{openApp:appOpen,action:desktopAction});
}
export function addAppToPage(state,pageIndex,appId,save) {
  const app=getApp(appId);
  const page=state.desktop.pages[pageIndex];
  if(!app||!page)throw new Error("应用或桌面不存在");
  if(!state.installedApps.includes(appId))throw new Error("请先在应用商店安装该应用");
  if(page.items.some(x=>x.type==="app"&&x.app===appId))return;
  const index=page.items.length;
  page.items.push({id:crypto.randomUUID(),type:"app",app:appId,col:index%4+1,row:Math.floor(index/4)+1,colSpan:1,rowSpan:1});
  reflowPage(page);save();renderDesktop(state,{openApp:appOpen,action:desktopAction});
}
export function removeDesktopItem(state,pageId,itemId,save) {
  const page=state.desktop.pages.find(p=>p.id===pageId);
  if(!page)return;
  page.items=page.items.filter(i=>i.id!==itemId);
  save();renderDesktop(state,{openApp:appOpen,action:desktopAction});
}
export function moveDesktopItem(state,fromPageId,toPageId,itemId,targetId,save) {
  const from=state.desktop.pages.find(p=>p.id===fromPageId);
  const to=state.desktop.pages.find(p=>p.id===toPageId);
  if(!from||!to)return;
  const idx=from.items.findIndex(i=>i.id===itemId);
  if(idx<0)return;
  const [item]=from.items.splice(idx,1);
  if(targetId) {
    const t=to.items.findIndex(i=>i.id===targetId);
    to.items.splice(t<0?to.items.length:t,0,item);
  } else to.items.push(item);
  reflowPage(from);if(to!==from)reflowPage(to);
  save();renderDesktop(state,{openApp:appOpen,action:desktopAction});
}
export function setWidgetPhoto(state,itemId,assetId,save) {
  for(const p of state.desktop.pages){
    const w=p.items.find(i=>i.id===itemId);
    if(w){w.assetId=assetId;save();renderDesktop(state,{openApp:appOpen,action:desktopAction});return;}
  }
}
export function resizeDesktopItem(state,itemId,colSpan,rowSpan,save) {
  for(const p of state.desktop.pages){
    const item=p.items.find(i=>i.id===itemId);
    if(item){item.colSpan=Math.max(1,Math.min(4,Number(colSpan)||1));item.rowSpan=Math.max(1,Math.min(5,Number(rowSpan)||1));save();renderDesktop(state,{openApp:appOpen,action:desktopAction});return;}
  }
}
export function renameDesktopPage(state,pageIndex,name,save) {
  const page=state.desktop.pages[pageIndex];if(page){page.name=name.trim()||page.name;save();renderDesktop(state,{openApp:appOpen,action:desktopAction});}
}
export function bindDesktop(state,save,callbacks={}) {
  $("desktop-viewport").addEventListener("scroll",()=>{
    const i=Math.round($("desktop-viewport").scrollLeft/Math.max(1,$("desktop-viewport").clientWidth));
    if(i!==state.desktop.activePage){state.desktop.activePage=i;$("desktop-label").textContent=state.desktop.pages[i]?.name||`桌面 ${i+1}`;$("page-dots").querySelectorAll("button").forEach((b,n)=>b.classList.toggle("active",n===i));save();}
  },{passive:true});
  $("add-desktop-page").addEventListener("click",()=>addDesktopPage(state,save));
  $("manage-desktop-pages").addEventListener("click",()=>callbacks.managePages?.());
  $("page-dots").addEventListener("click",e=>{const b=e.target.closest("[data-go-page]");if(b)setActivePage(state,Number(b.dataset.goPage),save);});
  $("desktop-track").addEventListener("click",e=>{
    const app=e.target.closest("[data-open-app]");
    if(app){appOpen(app.dataset.openApp);return;}
    const photo=e.target.closest("[data-edit-photo-widget]");
    if(photo){desktopAction("edit-photo",photo.dataset.editPhotoWidget);return;}
    const generic=e.target.closest("[data-open-widget]");
    if(generic){desktopAction("open-widget",generic.dataset.openWidget);return;}
    const add=e.target.closest("[data-desktop-add-app]");
    if(add)desktopAction("add-app",state.desktop.activePage);
  });
  $("desktop-track").addEventListener("contextmenu",e=>{
    const item=e.target.closest("[data-item-id]");if(!item)return;
    e.preventDefault();desktopAction("context-item",{itemId:item.dataset.itemId,pageId:item.closest("[data-page-id]")?.dataset.pageId,x:e.clientX,y:e.clientY});
  });
  let suppressNextClick=false;
  $("desktop-track").addEventListener("click",e=>{
    if(suppressNextClick){suppressNextClick=false;e.preventDefault();e.stopPropagation();}
  },true);
  $("desktop-track").addEventListener("pointerdown",e=>{
    const item=e.target.closest("[data-item-id]");if(!item)return;
    const itemId=item.dataset.itemId, pageId=item.closest("[data-page-id]")?.dataset.pageId;
    activePointer={itemId,pageId,x:e.clientX,y:e.clientY,pointerId:e.pointerId,item,dragging:false,targetId:null,targetPageId:pageId,edgeDirection:0};
    longPressed=false;
    longPressTimer=setTimeout(()=>{
      if(!activePointer||activePointer.dragging)return;
      longPressed=true;item.classList.add("dragging");
      desktopAction("context-item",{itemId,pageId,x:e.clientX,y:e.clientY,longPress:true});
    },520);
  },{passive:true});
  $("desktop-track").addEventListener("pointermove",e=>{
    if(!activePointer||e.pointerId!==activePointer.pointerId)return;
    const distance=Math.hypot(e.clientX-activePointer.x,e.clientY-activePointer.y);
    if(distance>12&&!activePointer.dragging&&!longPressed){
      clearTimeout(longPressTimer);longPressTimer=null;activePointer.dragging=true;
      activePointer.item.classList.add("dragging");
    }
    if(!activePointer.dragging)return;
    e.preventDefault();
    const viewport=$("desktop-viewport"),rect=viewport.getBoundingClientRect();
    let direction=0;
    if(e.clientX>rect.right-24)direction=1;else if(e.clientX<rect.left+24)direction=-1;
    if(direction&&direction!==activePointer.edgeDirection){
      const next=state.desktop.activePage+direction;
      if(next>=0&&next<state.desktop.pages.length){
        activePointer.edgeDirection=direction;
        viewport.scrollTo({left:next*viewport.clientWidth,behavior:"smooth"});
      }
    }else if(!direction)activePointer.edgeDirection=0;
    const under=document.elementFromPoint(e.clientX,e.clientY);
    const target=under?.closest("[data-item-id]");
    $("desktop-track").querySelectorAll(".drop-target").forEach(x=>x.classList.remove("drop-target"));
    if(target&&target!==activePointer.item){target.classList.add("drop-target");activePointer.targetId=target.dataset.itemId;activePointer.targetPageId=target.closest("[data-page-id]")?.dataset.pageId||state.desktop.pages[state.desktop.activePage]?.id;}
    else{activePointer.targetId=null;const page=under?.closest("[data-page-id]");activePointer.targetPageId=page?.dataset.pageId||state.desktop.pages[state.desktop.activePage]?.id;}
  },{passive:false});
  const finish=e=>{
    if(!activePointer||e.pointerId!==activePointer.pointerId)return;
    clearTimeout(longPressTimer);longPressTimer=null;
    const drag=activePointer;
    $("desktop-track").querySelectorAll(".dragging,.drop-target").forEach(x=>x.classList.remove("dragging","drop-target"));
    if(drag.dragging){
      suppressNextClick=true;
      moveDesktopItem(state,drag.pageId,drag.targetPageId||state.desktop.pages[state.desktop.activePage]?.id,drag.itemId,drag.targetId,save);
      e.preventDefault();
    }else if(longPressed)e.preventDefault();
    activePointer=null;longPressed=false;
  };
  $("desktop-track").addEventListener("pointerup",finish);
  $("desktop-track").addEventListener("pointercancel",finish);
}
export function refreshDesktopAssets() { photoAssets = []; }
