(()=>{'use strict';
const $=id=>document.getElementById(id), KEY='jiuwo_rebuild_v1';
const APPS=[
['phone','电话','☎'],['contacts','通讯录','♙'],['messages','信息','✉'],['wallet','钱包','▣'],
['shop','商城','◇'],['music','音乐','♫'],['gallery','相册','▧'],['camera','相机','◉'],
['files','文件','▤'],['browser','浏览器','◎'],['calendar','日历','▦'],['clock','时钟','◷'],
['weather','天气','☼'],['notes','备忘录','✎'],['reminders','提醒事项','✓'],['calculator','计算器','＋'],
['maps','地图','⌖'],['mail','邮件','＠'],['social','朋友圈','♡'],['games','游戏中心','♟'],
['characters','角色中心','✧'],['books','阅读','▥'],['podcasts','播客','◖'],['video','视频','▷'],
['translate','翻译','文'],['recorder','录音机','◉'],['health','健康','♡'],['fitness','运动','⌁'],
['appstore','应用商店','⊞'],['settings','设置','⚙'],['downloads','下载','↓'],['help','帮助','?']
];
const initial={wallet:{balance:1000,records:[]},contacts:[],cart:[],orders:[],products:[
{id:'p1',name:'无线蓝牙耳机',price:129,icon:'🎧',desc:'轻巧便携，虚拟商品示例'},
{id:'p2',name:'复古拍立得',price:299,icon:'📷',desc:'为相册增加一份仪式感'},
{id:'p3',name:'香氛蜡烛',price:89,icon:'🕯️',desc:'柔和木质香调'},
{id:'p4',name:'随身音乐播放器',price:199,icon:'🎵',desc:'复古外观，轻松收纳'},
{id:'p5',name:'毛绒玩偶',price:69,icon:'🧸',desc:'软乎乎的陪伴'},
{id:'p6',name:'星月台灯',price:159,icon:'💡',desc:'暖光氛围灯'}
],music:[],notes:[],posts:[],calls:[],messages:[],roles:[],photos:[],reminders:[],events:[],settings:{theme:'lavender',platformLinks:[]}};
let state=load(), stack=[{app:'home',sub:'main'}], toastTimer=null, selectedContact=null, audioUrl=null, currentAudio=null, gameBoard=[];
function load(){try{return Object.assign(structuredClone(initial),JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{return structuredClone(initial)}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch(e){toast('保存空间不足，请先导出备份');return false}}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2100)}
function appMeta(id){return APPS.find(a=>a[0]===id)||[id,id,'◈']}
function current(){return stack[stack.length-1]}
function open(app,sub){stack.push({app,sub:sub||'main'});render()}
function back(){if(stack.length>1){stack.pop();render()}else showHome()}
function showHome(){stack=[{app:'home',sub:'main'}];render()}
function photoSlots(app,sub){let key=app+'_'+sub;return '<div class="section-title">此空间的照片</div><div class="photo-slots">'+['wide','square','tiny'].map((shape,i)=>'<button class="photo-slot '+(shape==='square'?'square':shape==='tiny'?'tiny':'')+'" data-photo-slot="'+key+'_'+i+'"><span>＋ 添加照片</span></button>').join('')+'</div>'}
function fillPhotos(){document.querySelectorAll('[data-photo-slot]').forEach(el=>{let k=el.dataset.photoSlot,src=state.photos.find(x=>x.key===k)?.src;if(src){el.classList.add('filled');el.innerHTML='<img src="'+src+'" alt="已添加的照片"><button class="slot-remove" data-remove-photo="'+k+'">×</button>'}})}
function appButton(a){return '<button class="app-icon" data-open="'+a[0]+'"><span class="app-glyph">'+a[2]+'</span><span>'+a[1]+'</span></button>'}
function renderHome(){let d=new Date();$('statusTime').textContent=d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});$('homeClock').textContent=$('statusTime').textContent;$('dateText').textContent=d.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
let pages=[APPS.slice(0,12),APPS.slice(12,24),APPS.slice(24,32),[['profile','我的空间','◉'],['search','全局搜索','⌕'],['appstore','应用商店','⊞'],['settings','设置','⚙']],APPS.slice(0,8)];
$('homePager').innerHTML=pages.map((p,i)=>'<div class="home-page">'+(i===0?'<button class="home-widget" data-open="calendar"><small>MY DAY</small><b>今天也要好好生活</b><span>日历 · '+d.toLocaleDateString('zh-CN')+'</span></button>':i===1?'<button class="home-widget" data-open="wallet"><small>JIUWO WALLET</small><b>¥ '+state.wallet.balance.toFixed(2)+'</b><span>虚拟钱包 · 查看余额与收支</span></button>':i===2?'<button class="home-widget" data-open="music"><small>NOW PLAYING</small><b>音乐空间</b><span>导入本地音乐，建立你的播放列表</span></button>':i===3?'<button class="home-widget" data-open="characters"><small>MY WORLDS</small><b>'+state.roles.length+' 个角色空间</b><span>角色设定、聊天、世界与记忆</span></button>':'<button class="home-widget" data-open="shop"><small>JIUWO MALL</small><b>虚拟商城</b><span>浏览商品 · 加入购物车 · 订单管理</span></button>')+'<div class="icon-grid">'+p.map(x=>appButton(Array.isArray(x)?x:appMeta(x[0]))).join('')+'</div>'+photoSlots('home','page'+i)+'</div>').join('');
$('homeDots').textContent='●  ●  ●  ●  ●';$('dock').innerHTML=['phone','messages','shop','wallet'].map(x=>appButton(appMeta(x))).join('')}
function renderDrawer(){let groups={通讯与关系:['phone','contacts','messages','mail','social'],生活工具:['calendar','clock','weather','notes','reminders','calculator','maps','files','browser'],娱乐与内容:['music','gallery','camera','video','books','podcasts','games'],角色与系统:['characters','wallet','shop','appstore','settings','downloads','health','fitness','translate','recorder','help']};$('drawerScreen').innerHTML='<h1 class="page-heading">应用程序</h1><input class="field" id="drawerSearch" placeholder="搜索应用名称"><div id="drawerResults">'+Object.entries(groups).map(([g,ids])=>'<div class="section-title">'+g+'</div><div class="app-grid">'+ids.map(x=>appButton(appMeta(x))).join('')+'</div>').join('')+'</div>'; }
function render(){let c=current();document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));$('topbar').classList.toggle('visible',c.app!=='home');if(c.app==='home'){$('homeScreen').classList.add('active');renderHome();return}if(c.app==='drawer'){$('drawerScreen').classList.add('active');renderDrawer();$('pageTitle').textContent='应用抽屉';return}if(c.app==='search'){$('searchScreen').classList.add('active');renderSearch();$('pageTitle').textContent='搜索';return}
$('appScreen').classList.add('active');let meta=appMeta(c.app);$('pageTitle').textContent=meta[1];$('pageSubtitle').textContent='JIUWO · '+meta[0].toUpperCase();$('appScreen').innerHTML=renderApp(c.app,c.sub);fillPhotos();if(c.app==='music')renderMusicList();if(c.app==='games'&&c.sub==='2048')draw2048();if(c.app==='phone'&&c.sub==='dial')$('dialDisplay').textContent='';}
function renderSearch(){ $('searchScreen').innerHTML='<h1 class="page-heading">搜索</h1><input class="field" id="globalSearch" placeholder="搜索应用、联系人、商品、备忘录"><div id="searchResults" class="stack"></div>'; }
function section(title,html){return '<div class="section-title">'+title+'</div>'+html}
function listItem(icon,title,desc,action){return '<button class="list-item" data-open="'+action+'"><span class="list-icon">'+icon+'</span><span class="grow" style="text-align:left"><b>'+title+'</b><small>'+desc+'</small></span><span>›</span></button>'}
function renderApp(app,sub){
let head='<h1 class="page-heading">'+appMeta(app)[1]+'</h1><p class="muted">独立应用空间 · 内容保存在酒窝内部</p>';
let body='';
switch(app){
case 'phone': body=sub==='main'?head+phoneHome():sub==='dial'?head+phoneDial():head+phoneLogs();break;
case 'contacts': body=sub==='main'?head+contactsHome():head+contactDetail(sub);break;
case 'messages': body=head+messagesHome(sub);break;
case 'wallet': body=sub==='main'?head+walletHome():head+walletAction(sub);break;
case 'shop': body=sub==='main'?head+shopHome():sub==='cart'?head+cartHome():sub==='orders'?head+ordersHome():head+productDetail(sub);break;
case 'music': body=sub==='main'?head+musicHome():head+musicSub(sub);break;
case 'gallery': body=head+galleryHome();break;
case 'camera': body=head+'<div class="card"><p>网页端相机需要浏览器授权。你可以拍摄或从设备选择照片。</p><input class="field" type="file" accept="image/*" capture="environment" id="cameraInput"><button class="btn btn-block" data-open="gallery">打开相册</button></div>';break;
case 'files': body=head+filesHome(sub);break;
case 'browser': body=head+'<div class="row"><input class="field" id="browserAddress" placeholder="输入网址或搜索"><button class="btn" id="browserGo">前往</button></div><p class="muted">外部网页将在新标签页打开。酒窝不会伪装成系统浏览器或读取其他应用的私有数据。</p>'+section('常用入口',['搜索','维基百科','GitHub'].map((x,i)=>'<button class="list-item" data-url="'+['https://www.google.com','https://www.wikipedia.org','https://github.com'][i]+'">'+x+'　›</button>').join(''));break;
case 'calendar': body=head+calendarHome(sub);break;
case 'clock': body=head+clockHome(sub);break;
case 'weather': body=head+'<div class="card"><div class="amount">天气空间</div><p class="muted">可手动选择城市或授权浏览器定位。当前网页不会伪造实时天气。</p><input class="field" id="weatherCity" placeholder="输入城市名称"><button class="btn btn-block" id="weatherSearch">查询天气服务</button></div>';break;
case 'notes': body=head+notesHome(sub);break;
case 'reminders': body=head+remindersHome();break;
case 'calculator': body=head+calculatorHome();break;
case 'maps': body=head+'<div class="card"><p>地点与行程空间。可保存地点、建立路线清单；实际导航将跳转到外部地图服务。</p><input class="field" id="placeInput" placeholder="地点名称或地址"><button class="btn btn-block" id="savePlace">保存地点</button><div id="placeList"></div></div>';break;
case 'mail': body=head+'<div class="card"><p>邮件空间可记录模拟邮件和草稿。连接真实邮箱需单独授权邮箱服务，当前不会冒充已连接。</p><button class="btn btn-block" data-open="mail-compose">写邮件</button><div class="empty">尚未连接邮箱账户</div></div>';break;
case 'social': body=head+socialHome();break;
case 'games': body=sub==='main'?head+gamesHome():head+gameDetail(sub);break;
case 'characters': body=sub==='main'?head+charactersHome():head+characterDetail(sub);break;
case 'books':case 'podcasts':case 'video':case 'translate':case 'recorder':case 'health':case 'fitness':case 'downloads':case 'help':case 'appstore':case 'profile':case 'settings': body=head+genericApp(app,sub);break;
default:body=head+genericApp(app,sub);
}
return body+photoSlots(app,sub);
}
function phoneHome(){return section('拨号与通话','<div class="card"><div class="amount" id="dialDisplay">输入号码</div><button class="btn btn-block" data-open="dial">打开拨号键盘</button></div>')+section('最近通话',state.calls.slice(-4).reverse().map(x=>listItem('☎',esc(x.name||x.number),new Date(x.at).toLocaleString(),'logs')).join('')||'<div class="empty">暂无通话记录</div>')+section('快捷入口',listItem('♙','通讯录','管理角色与联系人','contacts')+listItem('▣','通话记录','查看拨出与未接来电','logs'))}
function phoneDial(){return '<div class="card"><div class="amount" id="dialDisplay"> </div><input class="field" id="dialNumber" placeholder="输入电话号码或联系人"><div class="keypad">'+['1','2','3','4','5','6','7','8','9','*','0','#'].map(x=>'<button data-dial="'+x+'">'+x+'</button>').join('')+'</div><button class="btn btn-block" id="callNow" style="margin-top:12px">拨打虚拟电话</button></div>'}
function phoneLogs(){return state.calls.slice().reverse().map(x=>'<div class="list-item"><span class="list-icon">☎</span><span class="grow"><b>'+esc(x.name||x.number)+'</b><small>'+new Date(x.at).toLocaleString()+' · '+esc(x.type)+'</small></span></div>').join('')||'<div class="empty">暂无通话记录</div>'}
function contactsHome(){return '<button class="btn btn-block" id="addContact">＋ 新建联系人</button>'+state.contacts.map((c,i)=>'<button class="list-item" data-open="contacts-contact-'+i+'"><span class="list-icon">'+esc(c.name[0]||'♙')+'</span><span class="grow" style="text-align:left"><b>'+esc(c.name)+'</b><small>'+esc(c.phone||'未填写号码')+' · '+esc(c.relation||'联系人')+'</small></span>›</button>').join('')||'<div class="empty">还没有联系人。可以添加普通联系人，也可以关联已有角色。</div>'}
function contactDetail(s){let i=Number(s.split('-')[1]),c=state.contacts[i];if(!c)return '<div class="empty">联系人不存在</div>';return '<div class="card"><div class="amount">'+esc(c.name)+'</div><p>'+esc(c.relation||'联系人')+' · '+esc(c.phone||'未填写')+'</p><p>'+esc(c.note||'')+'</p><div class="actions"><button class="btn" data-call-contact="'+i+'">拨打</button><button class="btn-secondary" data-message-contact="'+i+'">发消息</button></div></div><button class="btn-secondary btn-block" data-delete-contact="'+i+'">删除联系人</button>'}
function messagesHome(sub){return '<button class="btn btn-block" id="newMessage">＋ 新建会话</button>'+state.messages.map((m,i)=>'<button class="list-item" data-open="thread-'+i+'"><span class="list-icon">✉</span><span class="grow" style="text-align:left"><b>'+esc(m.name)+'</b><small>'+esc(m.items.at(-1)?.text||'新会话')+'</small></span>›</button>').join('')||'<div class="empty">暂无会话。可以从通讯录或角色空间发起聊天。</div>'}
function walletHome(){return '<div class="balance-card"><small>JIUWO VIRTUAL WALLET</small><div class="amount">¥ '+Number(state.wallet.balance).toFixed(2)+'</div><small>仅用于酒窝内部的虚拟互动，不关联真实账户</small></div><div class="app-grid"><button class="btn" data-open="wallet-topup">自定义余额</button><button class="btn-secondary" data-open="wallet-transfer">转账</button><button class="btn-secondary" data-open="wallet-redpacket">发红包</button><button class="btn-secondary" data-open="wallet-records">收支明细</button></div>'+section('最近记录',state.wallet.records.slice(-4).reverse().map(x=>'<div class="list-item"><span class="grow"><b>'+esc(x.title)+'</b><small>'+new Date(x.at).toLocaleString()+'</small></span><b>'+(x.delta>=0?'+':'')+x.delta.toFixed(2)+'</b></div>').join('')||'<div class="empty">还没有收支记录</div>')}
function walletAction(s){if(s==='wallet-topup')return '<div class="card"><p>设置虚拟钱包余额</p><input class="field" id="balanceInput" type="number" min="0" step=".01" placeholder="输入新的余额"><button class="btn btn-block" id="setBalance">保存余额</button></div>';if(s==='transfer'||s==='redpacket')return '<div class="card"><p>'+(s==='wallet-transfer'?'向角色或联系人转账':'发送虚拟红包')+'</p><input class="field" id="payTo" placeholder="收款人"><input class="field" id="payAmount" type="number" min=".01" placeholder="金额"><input class="field" id="payNote" placeholder="备注 / 红包祝福"><button class="btn btn-block" id="sendMoney">'+(s==='wallet-transfer'?'确认转账':'发送红包')+'</button></div>';return state.wallet.records.slice().reverse().map(x=>'<div class="list-item"><span class="grow"><b>'+esc(x.title)+'</b><small>'+new Date(x.at).toLocaleString()+'</small></span><b>'+(x.delta>=0?'+':'')+x.delta.toFixed(2)+'</b></div>').join('')||'<div class="empty">暂无明细</div>'}
function shopHome(){return '<div class="row"><button class="btn grow" data-open="cart">购物车 ('+state.cart.reduce((n,x)=>n+x.qty,0)+')</button><button class="btn-secondary grow" data-open="orders">我的订单</button></div>'+section('商品分类','<div class="row">'+['数码','家居','礼物','生活'].map(x=>'<span class="pill">'+x+'</span>').join('')+'</div>')+section('为你挑选','<div class="product-grid">'+state.products.map(p=>'<div class="product"><div class="product-art">'+p.icon+'</div><b>'+esc(p.name)+'</b><small>'+esc(p.desc)+'</small><strong>¥ '+p.price+'</strong><div class="actions"><button class="btn-secondary" data-product="'+p.id+'">详情</button><button class="btn" data-add-cart="'+p.id+'">加入</button></div></div>').join('')+'</div>')}
function productDetail(id){let p=state.products.find(x=>x.id===id);if(!p)return '<div class="empty">商品不存在</div>';return '<div class="product"><div class="product-art" style="height:180px;font-size:65px">'+p.icon+'</div><h2>'+esc(p.name)+'</h2><strong>¥ '+p.price+'</strong><p class="muted">'+esc(p.desc)+'</p><p class="muted">虚拟商城商品，仅在酒窝内部完成购买与赠送。</p><button class="btn btn-block" data-add-cart="'+p.id+'">加入购物车</button></div>'}
function cartHome(){return state.cart.map(x=>{let p=state.products.find(p=>p.id===x.id);return '<div class="list-item"><span class="list-icon">'+p.icon+'</span><span class="grow"><b>'+esc(p.name)+'</b><small>¥ '+p.price+' × '+x.qty+'</small></span><button class="btn-secondary" data-cart-minus="'+x.id+'">−</button><button class="btn-secondary" data-cart-plus="'+x.id+'">＋</button></div>'}).join('')+'<div class="card"><b>合计：¥ '+cartTotal().toFixed(2)+'</b><button class="btn btn-block" id="checkout" style="margin-top:10px">确认下单</button></div>'||'<div class="empty">购物车还是空的</div>'}
function cartTotal(){return state.cart.reduce((n,x)=>n+(state.products.find(p=>p.id===x.id)?.price||0)*x.qty,0)}
function ordersHome(){return state.orders.slice().reverse().map(o=>'<div class="card"><b>订单 '+esc(o.id)+'</b><p class="muted">'+new Date(o.at).toLocaleString()+' · '+esc(o.status)+'</p><p>¥ '+o.total.toFixed(2)+' · '+o.items.length+' 件商品</p><button class="btn-secondary" data-cancel-order="'+o.id+'">取消订单</button></div>').join('')||'<div class="empty">暂无订单</div>'}
function musicHome(){return '<div class="player"><div class="player-art">♫</div><b id="trackTitle">选择一首音乐</b><p class="muted">本地音乐只保存在当前设备空间</p><audio id="audioPlayer" controls></audio></div><label class="btn btn-block" style="margin-top:12px">＋ 从设备导入音乐<input id="musicImport" type="file" accept="audio/*" multiple hidden></label><div class="card"><b>外部音乐平台连接</b><p class="muted">可查看授权连接入口。只有平台开放官方 OAuth/API 时才可连接；不收集账号密码，也不伪造扫码登录。</p><button class="btn-secondary btn-block" data-open="music-platforms">管理平台连接</button></div>'+section('播放列表','<div id="musicList"></div>')}
function musicSub(s){return '<div class="card"><h3>平台连接与导入</h3><p class="muted">网易云音乐、QQ 音乐等平台需要官方授权能力。此处先管理连接状态和导入方式，不会用非官方方式读取账号。</p>'+['网易云音乐','QQ音乐','Apple Music','Spotify'].map(x=>'<div class="list-item"><span class="grow"><b>'+x+'</b><small>等待官方授权接口配置</small></span><button class="btn-secondary" data-platform="'+x+'">连接设置</button></div>').join('')+'</div>'}
function renderMusicList(){let el=$('musicList');if(!el)return;el.innerHTML=state.music.map((m,i)=>'<button class="list-item" data-play-track="'+i+'"><span class="list-icon">♫</span><span class="grow" style="text-align:left"><b>'+esc(m.name)+'</b><small>本次会话导入 · 点击播放</small></span>▶</button>').join('')||'<div class="empty">还没有导入音乐</div>'}
function galleryHome(){return '<label class="btn btn-block">＋ 添加照片<input id="galleryImport" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden></label><p class="muted">照片以本地相册形式管理。页面内的照片框也可以分别添加图片。</p><div id="galleryList" class="stack"></div>'}
function filesHome(){return '<div class="card"><p>文件空间支持本地文件导入、分类与导出。浏览器安全限制下，只能访问你主动选择的文件。</p><input class="field" type="file" id="fileImport" multiple></div><div class="empty">尚无文件记录</div>'}
function calendarHome(){let d=new Date();return '<div class="card"><div class="amount">'+d.getDate()+'</div><b>'+d.toLocaleDateString('zh-CN',{year:'numeric',month:'long',weekday:'long'})+'</b><p class="muted">日程与角色共同事件可在这里管理。</p><button class="btn btn-block" id="addEvent">＋ 添加日程</button></div>'+state.events.map(e=>'<div class="list-item"><span class="list-icon">▦</span><span class="grow"><b>'+esc(e.title)+'</b><small>'+esc(e.date)+'</small></span></div>').join('')}
function clockHome(){return '<div class="card"><div class="amount">'+new Date().toLocaleTimeString('zh-CN')+'</div><p class="muted">闹钟、计时器和秒表空间</p><button class="btn btn-block" id="setAlarm">＋ 添加闹钟</button></div><div class="empty">尚无闹钟</div>'}
function notesHome(){return '<textarea class="field" id="noteText" rows="5" placeholder="写点什么…"></textarea><button class="btn btn-block" id="saveNote">保存备忘录</button>'+state.notes.slice().reverse().map((n,i)=>'<div class="card"><small class="muted">'+new Date(n.at).toLocaleString()+'</small><p>'+esc(n.text)+'</p><button class="btn-secondary" data-delete-note="'+i+'">删除</button></div>').join('')}
function remindersHome(){return '<button class="btn btn-block" id="addReminder">＋ 新建提醒</button>'+state.reminders.map(x=>'<div class="list-item"><span class="grow"><b>'+esc(x.text)+'</b><small>'+esc(x.when||'未设置时间')+'</small></span><span class="pill">'+(x.done?'已完成':'待办')+'</span></div>').join('')||'<div class="empty">暂无提醒</div>'}
function calculatorHome(){return '<div class="card"><input class="field" id="calcInput" placeholder="例如：(12+8)*3"><button class="btn btn-block" id="calcRun">计算</button><div class="amount" id="calcResult">0</div><p class="muted">仅计算输入的数学表达式。</p></div>'}
function socialHome(){return '<textarea class="field" id="postText" rows="3" placeholder="记录此刻…"></textarea><button class="btn btn-block" id="publishPost">发布动态</button>'+state.posts.slice().reverse().map(p=>'<div class="card"><small class="muted">'+new Date(p.at).toLocaleString()+'</small><p>'+esc(p.text)+'</p><div class="row"><span class="pill">可见范围：'+esc(p.scope||'自己')+'</span></div></div>').join('')||'<div class="empty">还没有动态</div>'}
function gamesHome(){let games=[['2048','2048 数字合并','单人益智'],['word','词语接龙','文字游戏'],['guess','数字炸弹','派对游戏'],['quiz','知识问答','知识挑战'],['memory','记忆翻牌','记忆挑战'],['tictactoe','井字棋','双人棋盘'],['sudoku','数独','逻辑挑战'],['story','互动故事','多分支剧情'],['mystery','海龟汤','推理游戏'],['werewolf','狼人杀','多人身份推理'],['undercover','谁是卧底','词语推理'],['chess','象棋','棋类空间'],['poker','扑克','卡牌空间'],['mahjong','麻将','棋牌空间']];return '<div class="stack">'+games.map(g=>listItem('♟',g[1],g[2],g[0])).join('')+'</div>'}
function gameDetail(s){if(s==='2048')return '<div class="card"><div>分数：<b id="gameScore">0</b></div><div class="game-board" id="gameBoard"></div><button class="btn btn-block" id="new2048">重新开始</button><p class="muted">使用方向键或滑动棋盘移动方块。</p></div>';return '<div class="card"><h2>'+esc(s)+'</h2><p class="muted">独立游戏空间。后续可在此实现完整规则、回合状态、AI 玩家与战绩存档。</p><button class="btn btn-block" id="startMiniGame">开始游戏</button><div id="miniGameArea"></div></div>'}
function charactersHome(){return '<button class="btn btn-block" id="createRole">＋ 创建角色</button>'+state.roles.map((r,i)=>'<button class="list-item" data-open="characters-role-'+i+'"><span class="list-icon">✧</span><span class="grow" style="text-align:left"><b>'+esc(r.name)+'</b><small>'+esc(r.desc||'独立角色空间')+'</small></span>›</button>').join('')||'<div class="empty">还没有角色。创建后可为每个角色单独管理设定、世界书、世界树、记忆、关系和聊天。</div>'}
function characterDetail(s){let i=Number(s.split('-')[1]),r=state.roles[i];if(!r)return '<div class="empty">角色不存在</div>';return '<div class="card"><h2>'+esc(r.name)+'</h2><p>'+esc(r.desc||'尚未填写人设')+'</p><button class="btn btn-block" data-role-chat="'+i+'">进入私人聊天</button></div>'+['人设资料','世界书','世界树','角色记忆','关系网络','主线剧情','角色偏好','模型配置'].map(x=>listItem('✧',x,'进入独立管理空间','role-'+i+'-'+x)).join('')}
function genericApp(app,sub){let desc={books:'书架、阅读进度、书签与摘录',podcasts:'节目订阅、单集列表与播放进度',video:'本地视频、收藏与观看记录',translate:'文本翻译、语言识别与常用语',recorder:'录音文件、标签与转写入口',health:'健康记录与习惯追踪，不替代医疗服务',fitness:'运动计划、训练记录与目标',downloads:'下载任务与文件归档',help:'功能说明、隐私边界与问题反馈',appstore:'应用发现、安装与卸载管理',settings:'桌面、通知、隐私、数据、模型与 API 设置',profile:'个人资料、头像、虚拟身份与偏好'};if(app==='settings')return '<div class="stack">'+['桌面与壁纸','通知与声音','隐私与权限','模型与 API','数据备份与恢复','照片框默认样式','应用管理','关于酒窝'].map(x=>listItem('⚙',x,'独立设置页面','setting-'+x)).join('')+'</div>';return '<div class="card"><p>'+esc(desc[app]||'独立应用空间')+'</p><p class="muted">每个功能会在自己的子页面中运行，并保留独立数据、设置与历史记录。</p><button class="btn btn-block" id="genericAction">新建 / 导入内容</button></div>'}
function openModal(title,content,action){$('modalLayer').innerHTML='<div class="modal"><h2>'+title+'</h2>'+content+'<div class="actions"><button class="btn-secondary" id="modalCancel">取消</button><button class="btn" id="modalConfirm">保存</button></div></div>';$('modalLayer').classList.add('open');$('modalCancel').onclick=closeModal;$('modalConfirm').onclick=()=>{action();closeModal()}}
function closeModal(){$('modalLayer').classList.remove('open')}
function addRecord(title,delta){state.wallet.balance+=delta;state.wallet.records.push({title,delta,at:Date.now()});save()}
function addCart(id){let x=state.cart.find(x=>x.id===id);if(x)x.qty++;else state.cart.push({id,qty:1});save();toast('已加入购物车');render()}
function start2048(){gameBoard=Array(16).fill(0);spawn();spawn();draw2048()}
function spawn(){let z=gameBoard.map((v,i)=>v===0?i:-1).filter(i=>i>=0);if(z.length)gameBoard[z[Math.floor(Math.random()*z.length)]]=Math.random()<.9?2:4}
function draw2048(){let el=$('gameBoard');if(!el)return;el.innerHTML=gameBoard.map(v=>'<div class="game-cell '+(v?'filled v'+v:'')+'">'+(v||'')+'</div>').join('')}
function move2048(dir){let old=gameBoard.join(','),lines=[];for(let r=0;r<4;r++){let line=dir==='left'||dir==='right'?gameBoard.slice(r*4,r*4+4):[0,1,2,3].map(c=>gameBoard[c*4+r]);if(dir==='right'||dir==='down')line.reverse();line=line.filter(Boolean);for(let i=0;i<line.length-1;i++)if(line[i]===line[i+1]){line[i]*=2;line.splice(i+1,1)}while(line.length<4)line.push(0);if(dir==='right'||dir==='down')line.reverse();lines.push(line)}for(let r=0;r<4;r++)for(let c=0;c<4;c++)gameBoard[dir==='left'||dir==='right'?r*4+c:c*4+r]=lines[r][c];if(old!==gameBoard.join(','))spawn();draw2048()}
document.addEventListener('click',e=>{
let t=e.target.closest('[data-open]');if(t){let x=t.dataset.open;if(x==='drawer'||x==='search'){open(x);return}let hit=APPS.slice().sort((a,b)=>b[0].length-a[0].length).find(a=>x===a[0]||x.startsWith(a[0]+'-'));if(hit){open(hit[0],x===hit[0]?'main':x.slice(hit[0].length+1));return}open(x);return}
t=e.target.closest('[data-photo-slot]');if(t){let inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=()=>{let f=inp.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{state.photos=state.photos.filter(p=>p.key!==t.dataset.photoSlot);state.photos.push({key:t.dataset.photoSlot,src:r.result,name:f.name});save();render()};r.readAsDataURL(f)};inp.click();return}
t=e.target.closest('[data-remove-photo]');if(t){state.photos=state.photos.filter(p=>p.key!==t.dataset.removePhoto);save();render();return}
t=e.target.closest('[data-add-cart]');if(t){addCart(t.dataset.addCart);return}
t=e.target.closest('[data-product]');if(t){open('shop',t.dataset.product);return}
t=e.target.closest('[data-cart-plus]');if(t){let x=state.cart.find(x=>x.id===t.dataset.cartPlus);x.qty++;save();render();return}
t=e.target.closest('[data-cart-minus]');if(t){let x=state.cart.find(x=>x.id===t.dataset.cartMinus);if(--x.qty<=0)state.cart=state.cart.filter(y=>y!==x);save();render();return}
t=e.target.closest('[data-dial]');if(t){$('dialNumber').value+=t.dataset.dial;return}
t=e.target.closest('[data-call-contact]');if(t){let c=state.contacts[+t.dataset.callContact];state.calls.push({name:c.name,number:c.phone,at:Date.now(),type:'已拨出 · 虚拟通话'});save();toast('虚拟通话已结束，已写入通话记录');return}
t=e.target.closest('[data-message-contact]');if(t){let c=state.contacts[+t.dataset.messageContact];let m=state.messages.find(x=>x.name===c.name);if(!m){m={name:c.name,items:[]};state.messages.push(m)}open('messages');return}
t=e.target.closest('[data-delete-contact]');if(t){state.contacts.splice(+t.dataset.deleteContact,1);save();render();return}
t=e.target.closest('[data-platform]');if(t){toast(t.dataset.platform+'：等待官方授权接口配置');return}
t=e.target.closest('[data-play-track]');if(t){let m=state.music[+t.dataset.playTrack];if(m&&m.url){$('audioPlayer').src=m.url;$('trackTitle').textContent=m.name;$('audioPlayer').play()}else toast('请重新导入该音频文件');return}
t=e.target.closest('[data-delete-note]');if(t){state.notes.splice(state.notes.length-1-(+t.dataset.deleteNote),1);save();render();return}
t=e.target.closest('[data-cancel-order]');if(t){let o=state.orders.find(x=>x.id===t.dataset.cancelOrder);if(o&&o.status==='已付款'){o.status='已取消';addRecord('订单退款 '+o.id,o.total)}save();render();return}
t=e.target.closest('[data-role-chat]');if(t){open('messages','role-'+t.dataset.roleChat);return}
t=e.target.closest('[data-url]');if(t){window.open(t.dataset.url,'_blank','noopener');return}
});
document.addEventListener('click',e=>{
if(e.target.id==='backBtn')back();
if(e.target.id==='homeBtn')showHome();
if(e.target.id==='drawerBtn'){open('drawer')}
if(e.target.id==='recentBtn')toast('最近使用的应用：'+stack.slice(1).map(x=>appMeta(x.app)[1]).join('、'));
if(e.target.id==='addContact')openModal('新建联系人','<input class="field" id="mName" placeholder="姓名"><input class="field" id="mPhone" placeholder="电话"><input class="field" id="mRelation" placeholder="关系 / 角色"><textarea class="field" id="mNote" placeholder="备注"></textarea>',()=>{state.contacts.push({name:$('mName').value.trim()||'未命名联系人',phone:$('mPhone').value,relation:$('mRelation').value,note:$('mNote').value});save();render()});
if(e.target.id==='callNow'){let n=$('dialNumber').value.trim();if(!n)return toast('请输入号码或联系人');state.calls.push({number:n,at:Date.now(),type:'已拨出 · 虚拟通话'});save();toast('虚拟通话结束，已保存通话记录')}
if(e.target.id==='setBalance'){let n=Number($('balanceInput').value);if(!Number.isFinite(n)||n<0)return toast('请输入有效余额');let delta=n-state.wallet.balance;state.wallet.balance=n;state.wallet.records.push({title:'用户自定义余额',delta,at:Date.now()});save();render()}
if(e.target.id==='sendMoney'){let to=$('payTo').value.trim(),n=Number($('payAmount').value),note=$('payNote').value;if(!to||!Number.isFinite(n)||n<=0)return toast('请填写收款人和金额');if(n>state.wallet.balance)return toast('余额不足');addRecord((current().sub==='wallet-redpacket'?'红包给 ':'转账给 ')+to+' · '+note,-n);toast('已完成虚拟转账');render()}
if(e.target.id==='checkout'){let total=cartTotal();if(!state.cart.length)return toast('购物车为空');if(total>state.wallet.balance)return toast('钱包余额不足，请先调整虚拟余额');let items=state.cart.map(x=>({id:x.id,qty:x.qty}));addRecord('商城订单消费',-total);state.orders.push({id:'JW'+Date.now().toString().slice(-8),items,total,at:Date.now(),status:'已付款'});state.cart=[];save();toast('下单成功');render()}
if(e.target.id==='publishPost'){let v=$('postText').value.trim();if(!v)return toast('先写点内容');state.posts.push({text:v,at:Date.now(),scope:'自己'});save();render()}
if(e.target.id==='saveNote'){let v=$('noteText').value.trim();if(!v)return toast('内容为空');state.notes.push({text:v,at:Date.now()});save();render()}
if(e.target.id==='addEvent')openModal('添加日程','<input class="field" id="eventTitle" placeholder="日程标题"><input class="field" id="eventDate" type="datetime-local">',()=>{state.events.push({title:$('eventTitle').value,date:$('eventDate').value});save();render()});
if(e.target.id==='addReminder')openModal('新建提醒','<input class="field" id="reminderText" placeholder="提醒内容"><input class="field" id="reminderWhen" type="datetime-local">',()=>{state.reminders.push({text:$('reminderText').value,when:$('reminderWhen').value,done:false});save();render()});
if(e.target.id==='calcRun'){let s=$('calcInput').value;if(!/^[0-9+\-*\/().%\s]+$/.test(s))return toast('表达式包含不支持的字符');try{$('calcResult').textContent=Function('"use strict";return ('+s+')')()}catch{$('calcResult').textContent='表达式错误'}}
if(e.target.id==='savePlace'){let v=$('placeInput').value.trim();if(v){let el=document.createElement('div');el.className='list-item';el.textContent=v+' · '+ '打开地图';$('placeList').append(el)}}
if(e.target.id==='browserGo'){let v=$('browserAddress').value.trim();if(v)window.open(/^https?:\/\//i.test(v)?v:'https://www.google.com/search?q='+encodeURIComponent(v),'_blank','noopener')}
if(e.target.id==='weatherSearch'){let v=$('weatherCity').value.trim();if(v)window.open('https://www.google.com/search?q='+encodeURIComponent(v+' weather'),'_blank','noopener')}
if(e.target.id==='new2048'){start2048()}
if(e.target.id==='startMiniGame'){let el=$('miniGameArea');el.innerHTML='<p>游戏已创建。请选择玩法规则与参与人数。</p><button class="btn-secondary" id="miniRestart">重新开始</button>'}
if(e.target.id==='createRole')openModal('创建角色','<input class="field" id="roleName" placeholder="角色姓名"><textarea class="field" id="roleDesc" placeholder="人设、背景、性格、语言习惯"></textarea>',()=>{state.roles.push({name:$('roleName').value.trim()||'新角色',desc:$('roleDesc').value,memories:[],world:[],lore:[]});save();render()});
if(e.target.id==='genericAction')toast('该应用的独立功能空间已建立，具体模块将继续实现');
});
document.addEventListener('change',e=>{
if(e.target.id==='musicImport'){Array.from(e.target.files).forEach(f=>{let url=URL.createObjectURL(f);state.music.push({name:f.name,url});});save();render();toast('已导入 '+e.target.files.length+' 首音乐')}
if(e.target.id==='galleryImport'){Array.from(e.target.files).forEach(f=>{let rd=new FileReader();rd.onload=()=>{state.photos.push({key:'gallery_'+Date.now()+f.name,src:rd.result,name:f.name});save();render()};rd.readAsDataURL(f)})}
});
document.addEventListener('input',e=>{
if(e.target.id==='drawerSearch'){let q=e.target.value.toLowerCase();document.querySelectorAll('#drawerResults .app-icon').forEach(el=>el.style.display=el.textContent.toLowerCase().includes(q)?'flex':'none')}
if(e.target.id==='globalSearch'){let q=e.target.value.toLowerCase(),items=APPS.filter(a=>a[1].toLowerCase().includes(q));$('searchResults').innerHTML=items.map(a=>'<button class="list-item" data-open="'+a[0]+'">'+a[2]+'　'+a[1]+'</button>').join('')}
});
$('homePager').addEventListener('scroll',()=>{let i=Math.round($('homePager').scrollLeft/$('homePager').clientWidth);$('homeDots').textContent=Array.from({length:5},(_,n)=>n===i?'●':'○').join('　')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')back();if(current().app==='games'&&current().sub==='2048'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move2048(e.key.replace('Arrow','').toLowerCase())}});
$('homePager').addEventListener('touchstart',()=>{});
let touchX=0;$('appScreen').addEventListener('touchstart',e=>{touchX=e.touches[0].clientX},{passive:true});$('appScreen').addEventListener('touchend',e=>{if(current().app==='games'&&current().sub==='2048'){let dx=e.changedTouches[0].clientX-touchX;if(Math.abs(dx)>25)move2048(dx>0?'right':'left')}},{passive:true});
setInterval(()=>{$('statusTime').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});if(current().app==='clock')render()},30000);
render();
})();