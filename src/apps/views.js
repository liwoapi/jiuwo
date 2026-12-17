import { APP_REGISTRY, getApp, appCategories } from "../core/registry.js";
import { listAssets, assetUrl } from "../core/store.js";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = v => new Date(v || Date.now()).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
const button = (action,label,cls="secondary-button") => '<button class="'+cls+'" data-action="'+esc(action)+'">'+label+'</button>';
const empty = t => '<div class="empty-state">'+esc(t)+'</div>';
const header = (app,desc,extra="") => '<div class="app-page-head"><div><small>'+esc(app.category||"JIUWO APP")+'</small><h1>'+esc(app.name)+'</h1><p>'+esc(desc||app.desc||"")+'</p></div><div class="page-actions">'+extra+'</div></div>';
const field = (label,key,value="",placeholder="") => '<label class="field-label">'+esc(label)+'</label><input class="field" data-field="'+key+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'">';
const area = (label,key,value="",placeholder="") => '<label class="field-label">'+esc(label)+'</label><textarea class="field" data-field="'+key+'" placeholder="'+esc(placeholder)+'">'+esc(value)+'</textarea>';

function selectedRole(state){return state.roles.find(r=>r.id===state.ui?.activeRoleId)||state.roles[0]||null;}
function selectedSession(state){return state.sessions.find(s=>s.id===state.ui?.activeSessionId)||null;}
function roleSelect(state){return '<select class="field" data-field="activeRoleId"><option value="">选择角色</option>'+state.roles.map(r=>'<option value="'+esc(r.id)+'" '+(state.ui?.activeRoleId===r.id?'selected':'')+'>'+esc(r.name)+'</option>').join("")+'</select>';}
function tile(app,state){const c=state.customApps?.[app.id]||{};const glyph=c.iconData?'<img src="'+esc(c.iconData)+'" alt="">':esc(c.iconUrl||app.glyph);return '<button class="app-icon drawer-app" data-open-app="'+app.id+'"><span class="icon-art">'+glyph+'</span><span class="app-label">'+esc(c.name||app.name)+'</span></button>';}
function drawer(state,filter="",category="全部"){
 const items=APP_REGISTRY.filter(a=>state.installedApps.includes(a.id)&&(!filter||(a.name+a.id+a.desc+a.category).toLowerCase().includes(filter.toLowerCase()))&&(category==="全部"||a.category===category));
 return '<div class="drawer-summary"><b>已安装 '+state.installedApps.length+' 个应用</b><span>桌面快捷方式可单独管理</span></div><div class="app-grid drawer-grid">'+(items.map(a=>tile(a,state)).join("")||empty("没有找到匹配的应用。"))+'</div>';
}
function listItem(title,desc,actions){return '<div class="list-item"><div class="grow"><b>'+esc(title)+'</b><div class="hint">'+esc(desc||"")+'</div></div>'+(actions||"")+'</div>';}
function rolesView(state){
 const rows=state.roles.map(r=>'<div class="list-item"><div class="avatar">'+esc((r.name||"?")[0])+'</div><div class="grow"><b>'+esc(r.name)+'</b><div class="hint">'+esc((r.description||"尚未填写设定").slice(0,70))+'</div></div>'+button("open-role:"+r.id,"打开","small-button")+button("edit-role:"+r.id,"···","small-button")+'</div>').join("");
 return header(getApp("characters"),"角色资料、独立设定与卡片导入",button("import-character","导入角色卡","small-button"))+button("create-role","＋ 创建角色","primary-button")+'<input class="hidden-input" id="character-import" type="file" accept=".json,.png,.webp,.charx,.zip">'+(rows||empty("这里还没有角色。可创建角色，也可导入 JSON / PNG 角色卡。"));
}
function roleDetailView(state){
 const r=selectedRole(state);if(!r)return empty("请先创建或选择一个角色。");
 const entries=[["messages","聊天"],["worldtree","世界树"],["lorebook","世界书"],["memory","记忆中心"],["story","主线剧情"],["persona","用户人设"],["promptlab","Prompt 调试"],["api","模型路由"]];
 return header({name:r.name,category:"CHARACTER"},"角色独立空间",button("back-roles","返回","small-button"))+'<div class="card"><h3>人物设定</h3><p>'+esc(r.description||"尚未填写")+'</p>'+button("edit-role:"+r.id,"编辑资料","small-button")+'</div><div class="feature-grid">'+entries.map(x=>'<button class="feature-tile" data-open-app="'+x[0]+'"><b>'+x[1]+'</b><small>角色专属数据</small></button>').join("")+'</div>';
}
function inboxView(state){
 const rows=state.sessions.map(s=>{const role=state.roles.find(r=>(s.characterIds||[]).includes(r.id));const last=s.messages?.at(-1);return '<div class="list-item"><div class="avatar">'+esc((role?.name||s.title||"群")[0])+'</div><div class="grow"><b>'+esc(s.title||role?.name||"新会话")+'</b><div class="hint">'+esc(last?.content||"暂无消息")+'</div></div><span class="hint">'+fmt(last?.createdAt||s.createdAt)+'</span>'+button("open-session:"+s.id,"进入","small-button")+'</div>';}).join("");
 return header(getApp("messages"),"角色私聊与群聊使用独立会话")+button("new-chat","＋ 新建私聊","primary-button")+button("new-group","＋ 新建群聊","secondary-button")+(rows||empty("还没有会话。先创建角色，再建立私聊或群聊。"));
}
function chatView(state){
 const s=selectedSession(state);if(!s)return inboxView(state);
 const messages=(s.messages||[]).map(m=>'<div class="chat-line '+(m.role==="user"?"is-user":"")+'"><div class="chat-bubble '+(m.role==="user"?"user":"")+'">'+esc(m.content)+'</div><small>'+fmt(m.createdAt)+'</small></div>').join("");
 return header({name:s.title||"会话",category:s.type==="group"?"GROUP CHAT":"PRIVATE CHAT"},"消息仅在本会话作用域保存",button("chat-back","会话列表","small-button"))+'<div class="chat-toolbar"><span>'+(s.type==="group"?"多人会话":"角色私聊")+'</span><button data-action="chat-settings">会话设置</button></div><div class="chat-log" id="chat-log">'+(messages||empty("发送第一条消息，开始这个会话。"))+'</div><div class="chat-compose"><textarea id="chat-draft" rows="1" placeholder="发送消息…"></textarea><button class="primary-button" data-action="send-message">发送</button></div>';
}
function socialView(state){
 const posts=[...(state.posts||[])].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
 const postHtml=posts.map(p=>'<div class="card post-card"><div class="row"><div class="avatar">'+esc((p.author||"我")[0])+'</div><div class="grow"><b>'+esc(p.author||"我")+'</b><div class="hint">'+fmt(p.createdAt)+' · '+esc(p.visibility||"仅自己")+'</div></div></div><p>'+esc(p.content)+'</p><div class="post-actions">'+button("like-post:"+p.id,"♡ "+(p.likes?.length||0),"small-button")+button("comment-post:"+p.id,"评论","small-button")+(p.author==="我"?button("delete-post:"+p.id,"删除","small-button"):"")+'</div>'+(p.comments||[]).map(c=>'<p class="comment-line">'+esc(c.author||"我")+'：'+esc(c.content)+'</p>').join("")+'</div>').join("");
 return header(getApp("social"),"动态可见范围与角色互动权限独立设置")+'<div class="card"><textarea class="field" id="post-content" placeholder="记录一点此刻的想法…"></textarea><div class="row"><select class="field" id="post-visibility"><option value="private">仅自己可见</option><option value="friends">好友可见</option><option value="public">公开</option></select><button class="primary-button" data-action="publish-post">发布</button></div></div>'+(postHtml||empty("还没有动态。"));
}
async function galleryView(){
 const photos=await listAssets("image");
 const tiles=await Promise.all(photos.map(async a=>{const url=await assetUrl(a.id);return '<div class="photo-tile" data-asset-id="'+esc(a.id)+'"><img src="'+url+'" alt="'+esc(a.name)+'"><div class="photo-overlay"><small>'+esc(a.name)+'</small>'+button("add-widget:"+a.id,"放到桌面","small-button")+button("delete-asset:"+a.id,"删除","small-button")+'</div></div>'; }));
 return header(getApp("gallery"),"图片可以放到任意桌面分页",button("choose-gallery-photo","＋ 添加照片","primary-button"))+'<input class="hidden-input" id="gallery-input" type="file" accept="image/*" multiple><div class="photo-grid">'+(tiles.join("")||empty("相册还是空的。"))+'</div>';
}
async function musicView(){
 const tracks=await listAssets("audio");
 return header(getApp("music"),"本地音乐文件保存在设备中",button("choose-music","＋ 导入音乐","primary-button"))+'<input class="hidden-input" id="music-input" type="file" accept="audio/*" multiple><audio id="audio-player" class="music-player" controls></audio>'+(tracks.map(t=>listItem(t.name,Math.ceil(t.size/1024)+" KB",button("play-audio:"+t.id,"播放","small-button")+button("delete-asset:"+t.id,"删除","small-button"))).join("")||empty("尚未导入音乐。"));
}
function worldtreeView(state){
 const role=selectedRole(state);if(!role)return empty("先选择或创建角色。");
 const tree=state.worlds.find(w=>w.characterId===role.id)||{nodes:[],edges:[]};
 return header(getApp("worldtree"),role.name+" · 独立知识图谱")+roleSelect(state)+button("add-world-node","＋ 添加节点","primary-button")+(tree.nodes||[]).map(n=>'<div class="list-item"><div class="avatar">'+esc((n.type||"事")[0])+'</div><div class="grow"><b>'+esc(n.name)+'</b><div class="hint">'+esc(n.description||"")+'</div><small class="hint">'+esc(n.status||"待确认")+'</small></div>'+button("delete-world-node:"+n.id,"删除","small-button")+'</div>').join("")||empty("该角色的世界树还没有节点。世界树记录人物、地点、事件和关系，和世界书分开保存。");
}
function loreView(state){
 const role=selectedRole(state);if(!role)return empty("先选择角色。");
 const books=state.lorebooks.filter(b=>b.characterId===role.id);
 return header(getApp("lorebook"),role.name+" · 关键词触发的背景资料")+roleSelect(state)+button("add-lore-entry","＋ 新建世界书条目","primary-button")+(books.map(b=>'<div class="card"><h3>'+esc(b.title)+'</h3><p>关键词：'+esc((b.keys||[]).join("、"))+'</p><p>'+esc(b.content)+'</p><small class="hint">'+(b.enabled?"已启用":"已停用")+'</small></div>').join("")||empty("当前角色尚未绑定世界书条目。"));
}
function memoryView(state){
 const role=selectedRole(state);if(!role)return empty("先选择角色。");
 const list=state.memories.filter(m=>m.characterId===role.id);
 return header(getApp("memory"),role.name+" · 角色隔离记忆")+roleSelect(state)+button("add-memory","＋ 添加记忆","primary-button")+(list.map(m=>'<div class="card"><div class="row"><b class="grow">'+esc(m.type||"事件")+'</b><span class="pill">'+esc(m.status||"待确认")+'</span></div><p>'+esc(m.content)+'</p><small class="hint">'+fmt(m.createdAt)+' · 来源：'+esc(m.source||"手动")+'</small></div>').join("")||empty("没有记忆。AI 推断不会未经确认直接成为长期事实。"));
}
function personaView(state){return header(getApp("persona"),"用户身份档案，可按会话选择")+button("add-persona","＋ 新建用户人设","primary-button")+(state.personas.map(p=>'<div class="card"><b>'+esc(p.name)+'</b><p>'+esc(p.description)+'</p><small class="hint">'+(p.isDefault?"默认身份":"备用身份")+'</small>'+button("delete-persona:"+p.id,"删除","small-button")+'</div>').join("")||empty("尚未创建用户人设。"));}
function storyView(state){return header(getApp("story"),"主线剧情与私人聊天分开保存")+button("add-story","＋ 新建剧情","primary-button")+((state.stories||[]).map(s=>'<div class="card"><h3>'+esc(s.title)+'</h3><p>'+esc(s.summary||"")+'</p><small class="hint">'+esc(s.status||"规划中")+' · '+(s.chapters||[]).length+' 个章节</small></div>').join("")||empty("还没有主线剧情。"));}
function settingsView(state){
 return header(getApp("settings"),"桌面、通知、隐私与系统配置")+
 '<div class="settings-group"><h3>桌面显示</h3>'+field("图标大小（30–64）","iconSize",state.iconSettings.size)+field("图标文字大小（8–12）","labelSize",state.iconSettings.labelSize)+field("图标圆角（8–25）","iconRadius",state.iconSettings.radius)+field("网格列数（3–5）","gridColumns",state.iconSettings.gridColumns)+button("save-icon-settings","保存图标设置","primary-button")+'</div>'+
 '<div class="settings-group"><h3>壁纸</h3><input id="wallpaper-input" class="hidden-input" type="file" accept="image/*">'+button("choose-wallpaper","从相册选择壁纸","secondary-button")+button("clear-wallpaper","恢复默认壁纸","small-button")+'</div>'+
 '<div class="settings-group"><h3>通知与隐私</h3><label class="switchrow"><input type="checkbox" data-setting-toggle="notifications" '+(state.settings.notifications.enabled?"checked":"")+'> 开启站内通知</label><label class="switchrow"><input type="checkbox" data-setting-toggle="reduceMotion" '+(state.settings.reduceMotion?"checked":"")+'> 减少动画</label><label class="switchrow"><input type="checkbox" data-setting-toggle="cloudSync" '+(state.settings.cloudSync.enabled?"checked":"")+'> 启用云同步（默认关闭）</label><p class="hint">网页前台通知与浏览器关闭后的系统推送是两种能力；离线推送需要另行配置 Web Push。</p></div>'+
 '<div class="settings-group"><h3>模型与数据</h3>'+button("open-app:api","管理 API 配置","secondary-button")+button("open-app:backups","数据备份与恢复","secondary-button")+'</div>';
}
function apiView(state){
 const profiles=state.settings.apiProfiles||[];
 return header(getApp("api"),"API Key 仅保存在当前浏览器设备")+'<div class="card"><b>安全提示</b><p>当前为浏览器直连模式，API Key 会在浏览器本地保存并直接发送给服务商。正式云端密钥代理尚未启用，不要在公用设备配置密钥。</p></div>'+button("add-api-profile","＋ 添加服务商","primary-button")+(profiles.map(p=>'<div class="card"><b>'+esc(p.name)+'</b><p>'+esc(p.baseUrl)+' · '+esc(p.model)+'</p>'+button("edit-api:"+p.id,"编辑","small-button")+button("delete-api:"+p.id,"删除","small-button")+'</div>').join("")||empty("还没有 API 配置。"));
}
function backupView(state){
 return header(getApp("backups"),"完整备份包含角色、聊天、桌面、照片、音乐和设置")+'<div class="card"><b>本地完整备份</b><p>导出文件不包含 API 密钥。请保存到可信位置。恢复前会校验备份格式。</p>'+button("export-backup","导出完整备份","primary-button")+button("import-backup","导入并恢复","secondary-button")+'</div><input class="hidden-input" id="backup-input" type="file" accept="application/json"><div class="card"><b>云端备份</b><p>云同步默认关闭。账号绑定与跨设备恢复尚未完成，目前不会上传数据。</p><span class="pill">云同步待接通</span></div>';
}
function gamesView(){
 const games=[["ttt","井字棋","两人轮流落子","井"],["2048","2048","滑动合并数字","2048"],["memory","记忆翻牌","寻找相同配对","记"],["guess","猜数字","大小提示","猜"],["connect4","四子棋","连接四枚棋子获胜","四"],["othello","黑白棋","夹击并翻转棋子","黑"]];
 const coming=["狼人杀","谁是卧底","阿瓦隆","剧本杀","海龟汤","真心话大冒险","斗地主","麻将","德州扑克","UNO","象棋","国际象棋","接龙","虚拟宠物","房间装扮","经营模拟","旅行探索","密室逃脱","文字冒险"];
 return header(getApp("games"),"以下六款为本地规则游戏；其他玩法按规则引擎逐个开发")+'<div class="game-grid">'+games.map(g=>'<button class="game-tile" data-action="start-game:'+g[0]+'"><span class="game-symbol">'+g[3]+'</span><b>'+g[1]+'</b><small>'+g[2]+'</small></button>').join("")+'</div><div class="section-row"><h3>开发中</h3><span class="pill">'+coming.length+' 个规划玩法</span></div><div class="coming-grid">'+coming.map(n=>'<div class="coming-tile"><b>'+n+'</b><small>规则引擎开发中</small></div>').join("")+'</div>';
}
function simpleTool(app,state){
 switch(app.id){
 case "calculator":return header(app,"基础四则计算")+'<div class="calc-card"><div id="calc-display">0</div><div class="calc-keys">'+["AC","±","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","="].map(k=>'<button data-calc-key="'+k+'">'+k+'</button>').join("")+'</div></div>';
 case "notes":return header(app,"自动保存到本机")+'<div class="card"><input class="field" id="note-title" placeholder="标题"><textarea class="field note-editor" id="note-content" placeholder="写点什么…"></textarea><span id="note-save-status" class="hint">自动保存</span></div>'+(state.notes||[]).map(n=>listItem(n.title, n.content,button("open-note:"+n.id,"打开","small-button")+button("delete-note:"+n.id,"删除","small-button"))).join("");
 case "weather":return header(app,"使用设备定位获取天气")+'<div class="weather-card"><div class="weather-temperature" id="weather-temperature">—°</div><p id="weather-description">尚未获取天气</p>'+button("get-weather","获取本地天气","primary-button")+'</div>';
 case "browser":return header(app,"外部网页将在新标签页打开")+'<div class="browser-row"><input class="field" id="browser-query" placeholder="输入网址或搜索内容">'+button("browser-go","前往","primary-button")+'</div>';
 case "files":return header(app,"本地文件管理")+'<input type="file" id="file-picker" class="hidden-input" multiple>'+button("choose-files","＋ 导入文件","primary-button")+(state.files||[]).map(f=>listItem(f.name,Math.ceil((f.size||0)/1024)+" KB",button("download-file:"+f.id,"下载","small-button")+button("delete-file:"+f.id,"删除","small-button"))).join("")||empty("还没有导入文件。");
 case "wallet":return header(app,"本地模拟钱包，不关联真实支付")+'<div class="wallet-card"><small>JIUWO WALLET</small><b>¥ '+Number(state.wallet.balance||0).toFixed(2)+'</b><p>虚拟余额</p></div>'+button("wallet-change","调整模拟余额","secondary-button")+(state.wallet.ledger||[]).map(x=>listItem(x.title,fmt(x.createdAt),(x.amount<0?"−":"+")+"¥"+Math.abs(x.amount).toFixed(2))).join("")||empty("暂无交易记录。");
 case "market":return header(app,"虚拟商店，只用于模拟购物")+'<div class="card"><b>购物车（'+Object.values(state.market.cart||{}).reduce((a,b)=>a+b,0)+'）</b>'+button("market-cart","查看购物车","small-button")+'</div><div class="product-grid">'+["鲜花","书籍","唱片","香薰","咖啡","桌面摆件","文具","礼物"].map((n,i)=>'<div class="product-card"><div class="product-art">'+["✿","▤","♫","♨","☕","◇","✎","▢"][i]+'</div><b>'+n+'</b><span>¥ '+[38,42,66,59,28,88,16,128][i]+'.00</span>'+button("add-cart:"+i,"加入购物车","small-button")+'</div>').join("")+'</div>';
 case "contacts":return header(app,"角色通讯录和用户备注")+(state.roles.map(r=>listItem(r.name,"角色联系人",button("contact-chat:"+r.id,"聊天","small-button"))).join("")||empty("通讯录为空。"));
 case "appstore":{const rows=APP_REGISTRY.map(a=>listItem(a.name,a.desc+(a.external?" · 外部网页服务":""),a.external?button("external-open:"+a.id,"打开官网","small-button"):(a.essential?'<span class="pill">系统内置</span>':(state.installedApps.includes(a.id)?button("uninstall:"+a.id,"卸载","small-button"):button("install:"+a.id,"获取","primary-button")))));return header(app,"统一应用目录。内置应用、可安装应用和外部网页服务分开标识。") + '<div class="section-row"><h3>应用目录</h3><span class="pill">'+APP_REGISTRY.length+' 个应用</span></div>'+rows.join("");}
 case "api":return apiView(state);
 case "backups":return backupView(state);
 case "games":return gamesView();
 case "worldtree":return worldtreeView(state);
 case "lorebook":return loreView(state);
 case "memory":return memoryView(state);
 case "persona":return personaView(state);
 case "story":return storyView(state);
 case "settings":return settingsView(state);
 default:
   if(app.external)return header(app,"外部网站快捷入口")+'<div class="card"><p>'+esc(app.desc)+'</p>'+button("external-open:"+app.id,"打开官方网站","primary-button")+'</div>';
   return header(app,app.desc)+'<div class="card"><b>开发中</b><p>此应用已登记在统一应用清单中，业务界面尚未接入。为避免误导，暂时不提供伪装成可用的操作按钮。</p><span class="pill">开发中</span></div>';
 }
}
export async function renderApp(appId,state){
 const app=getApp(appId);if(!app)return empty("没有找到该应用。");
 if(app.id==="gallery")return galleryView();
 if(app.id==="music")return musicView();
 if(app.id==="characters")return rolesView(state);
 if(app.id==="messages")return state.ui?.activeSessionId?chatView(state):inboxView(state);
 if(app.id==="social")return socialView(state);
 if(app.id==="story")return storyView(state);
 if(app.id==="persona")return personaView(state);
 if(app.id==="worldtree")return worldtreeView(state);
 if(app.id==="lorebook")return loreView(state);
 if(app.id==="memory")return memoryView(state);
 if(app.id==="games")return gamesView();
 if(app.id==="settings")return settingsView(state);
 return simpleTool(app,state);
}
export { drawer, esc, empty, header, roleSelect, selectedRole, selectedSession };
