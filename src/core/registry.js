export const APP_REGISTRY = [
  {id:"messages",name:"消息",glyph:"✉",category:"通讯",desc:"角色私聊、会话列表与群聊入口",defaultInstalled:true,essential:true},
  {id:"contacts",name:"联系人",glyph:"♧",category:"通讯",desc:"角色通讯录、备注、置顶与分组",defaultInstalled:true,essential:true},
  {id:"phone",name:"电话",glyph:"⌕",category:"通讯",desc:"模拟拨号、角色通话入口",defaultInstalled:true,essential:true},
  {id:"calllog",name:"通话记录",glyph:"◷",category:"通讯",desc:"来电、去电与未接记录",defaultInstalled:true,essential:true},
  {id:"social",name:"朋友圈",glyph:"♡",category:"社交",desc:"动态、评论、点赞与可见范围",defaultInstalled:true,essential:true},
  {id:"groupchat",name:"群聊",glyph:"▤",category:"社交",desc:"多人会话、成员和发言设置",defaultInstalled:true,essential:true},
  {id:"characters",name:"角色中心",glyph:"♙",category:"AI与角色",desc:"角色卡、档案、版本与导入",defaultInstalled:true,essential:true},
  {id:"persona",name:"用户人设",glyph:"♧",category:"AI与角色",desc:"多套用户身份与独立资料",defaultInstalled:true,essential:true},
  {id:"worldtree",name:"世界树",glyph:"⌘",category:"AI与角色",desc:"角色专属知识图谱与关系节点",defaultInstalled:true,essential:true},
  {id:"lorebook",name:"世界书",glyph:"▥",category:"AI与角色",desc:"关键词条目、作用域与触发规则",defaultInstalled:true,essential:true},
  {id:"memory",name:"记忆中心",glyph:"◉",category:"AI与角色",desc:"分层记忆、来源、确认与冲突",defaultInstalled:true,essential:true},
  {id:"story",name:"剧情工坊",glyph:"⌁",category:"AI与角色",desc:"主线、章节、分支和剧情事件",defaultInstalled:true,essential:true},
  {id:"api",name:"模型中心",glyph:"⌘",category:"AI与角色",desc:"Provider、Model、任务路由和连接测试",defaultInstalled:true,essential:true},
  {id:"promptlab",name:"Prompt实验室",glyph:"≋",category:"AI与角色",desc:"上下文预览、注入项与预算调试",defaultInstalled:true,essential:true},
  {id:"translate",name:"翻译",glyph:"文",category:"AI与角色",desc:"原文、双语和目标语言设置",defaultInstalled:true,essential:true},
  {id:"voice",name:"语音工作台",glyph:"♫",category:"AI与角色",desc:"TTS、音色与语音消息入口",defaultInstalled:true,essential:true},
  {id:"gallery",name:"相册",glyph:"▧",category:"生活",desc:"照片、视频与桌面照片组件",defaultInstalled:true,essential:true},
  {id:"camera",name:"相机",glyph:"◎",category:"生活",desc:"调用设备摄像头并保存到相册",defaultInstalled:true,essential:true},
  {id:"music",name:"音乐",glyph:"♫",category:"生活",desc:"本地音乐库与播放列表",defaultInstalled:true,essential:true},
  {id:"files",name:"文件管理",glyph:"▰",category:"生活",desc:"本地文件、导入和导出管理",defaultInstalled:true,essential:true},
  {id:"browser",name:"浏览器",glyph:"◉",category:"生活",desc:"搜索与外部网页访问",defaultInstalled:true,essential:true},
  {id:"weather",name:"天气",glyph:"☼",category:"生活",desc:"本地天气预报",defaultInstalled:true,essential:true},
  {id:"calendar",name:"日历",glyph:"▦",category:"生活",desc:"日程、纪念日和剧情时间线",defaultInstalled:true,essential:true},
  {id:"clock",name:"时钟",glyph:"◷",category:"生活",desc:"时钟、闹钟和计时器",defaultInstalled:true,essential:true},
  {id:"notes",name:"备忘录",glyph:"▤",category:"工具",desc:"自动保存的文本笔记",defaultInstalled:true,essential:true},
  {id:"calculator",name:"计算器",glyph:"＋",category:"工具",desc:"基础与科学计算",defaultInstalled:true,essential:true},
  {id:"wallet",name:"钱包",glyph:"¥",category:"生活",desc:"本地模拟余额与交易记录",defaultInstalled:true,essential:true},
  {id:"market",name:"商城",glyph:"购",category:"生活",desc:"虚拟商品、购物车与模拟订单",defaultInstalled:true,essential:true},
  {id:"games",name:"游戏中心",glyph:"♟",category:"娱乐",desc:"六种本地规则游戏与派对游戏规划",defaultInstalled:true,essential:true},
  {id:"appstore",name:"应用商店",glyph:"▣",category:"系统",desc:"应用安装、卸载和恢复",defaultInstalled:true,essential:true},
  {id:"themes",name:"主题商店",glyph:"✧",category:"系统",desc:"主题、图标包和字体样式",defaultInstalled:true,essential:true},
  {id:"backups",name:"数据中心",glyph:"▤",category:"系统",desc:"全量备份、恢复与云同步",defaultInstalled:true,essential:true},
  {id:"settings",name:"系统设置",glyph:"⚙",category:"系统",desc:"桌面、通知、隐私与设备设置",defaultInstalled:true,essential:true},
  {id:"diagnostics",name:"诊断中心",glyph:"⌁",category:"系统",desc:"存储、迁移、错误和功能状态",defaultInstalled:true,essential:true},
  {id:"downloads",name:"下载管理",glyph:"⇩",category:"系统",desc:"浏览器与本地导入文件",defaultInstalled:true,essential:true},
  {id:"search",name:"全局搜索",glyph:"⌕",category:"系统",desc:"搜索角色、消息、文件和应用",defaultInstalled:true,essential:true},
  {id:"taobao",name:"淘宝",glyph:"淘",category:"外部应用",desc:"打开淘宝官方网页",defaultInstalled:false,external:true,url:"https://www.taobao.com"},
  {id:"wechat",name:"微信",glyph:"◉",category:"外部应用",desc:"打开微信网页版；不控制真实微信账号",defaultInstalled:false,external:true,url:"https://web.wechat.com"},
  {id:"weibo",name:"微博",glyph:"微",category:"外部应用",desc:"打开微博官方网页",defaultInstalled:false,external:true,url:"https://weibo.com"},
  {id:"bilibili",name:"哔哩哔哩",glyph:"哔",category:"外部应用",desc:"打开哔哩哔哩官方网页",defaultInstalled:false,external:true,url:"https://www.bilibili.com"},
  {id:"xiaohongshu",name:"小红书",glyph:"书",category:"外部应用",desc:"打开小红书网页",defaultInstalled:false,external:true,url:"https://www.xiaohongshu.com"},
  {id:"douyin",name:"抖音",glyph:"音",category:"外部应用",desc:"打开抖音网页",defaultInstalled:false,external:true,url:"https://www.douyin.com"}
];

export const DEFAULT_DOCK = ["messages","contacts","gallery","settings"];
export const DEFAULT_DESKTOP = {
  activePage: 0,
  pages: [
    {id:"page-1",name:"主屏",items:[
      {id:"w-clock",type:"widget",widget:"clock",col:1,row:1,colSpan:2,rowSpan:1},
      {id:"w-photo-1",type:"widget",widget:"photo",photoId:null,col:3,row:1,colSpan:2,rowSpan:2},
      ...["characters","social","camera","music","weather","calendar"].map((app,i)=>({id:"app-"+app,type:"app",app,col:(i%4)+1,row:3+Math.floor(i/4),colSpan:1,rowSpan:1}))
    ]},
    {id:"page-2",name:"角色空间",items:[
      {id:"w-photo-2",type:"widget",widget:"photo",photoId:null,col:1,row:1,colSpan:2,rowSpan:2},
      ...["persona","worldtree","lorebook","memory","story","groupchat","phone","calllog"].map((app,i)=>({id:"app-"+app,type:"app",app,col:(i%4)+1,row:3+Math.floor(i/4),colSpan:1,rowSpan:1}))
    ]},
    {id:"page-3",name:"工作台",items:[
      {id:"w-photo-3",type:"widget",widget:"photo",photoId:null,col:3,row:1,colSpan:2,rowSpan:2},
      ...["api","promptlab","translate","voice","files","browser","downloads","search"].map((app,i)=>({id:"app-"+app,type:"app",app,col:(i%4)+1,row:3+Math.floor(i/4),colSpan:1,rowSpan:1}))
    ]},
    {id:"page-4",name:"生活",items:[
      {id:"w-photo-4",type:"widget",widget:"photo",photoId:null,col:1,row:1,colSpan:2,rowSpan:2},
      ...["notes","calculator","wallet","market","games","appstore","themes","backups"].map((app,i)=>({id:"app-"+app,type:"app",app,col:(i%4)+1,row:3+Math.floor(i/4),colSpan:1,rowSpan:1}))
    ]},
    {id:"page-5",name:"系统",items:[
      {id:"w-photo-5",type:"widget",widget:"photo",photoId:null,col:3,row:1,colSpan:2,rowSpan:2},
      ...["clock","diagnostics"].map((app,i)=>({id:"app-"+app,type:"app",app,col:i+1,row:3,colSpan:1,rowSpan:1}))
    ]}
  ]
};

export function getApp(id) { return APP_REGISTRY.find(a => a.id === id) || null; }
export function appCategories() { return [...new Set(APP_REGISTRY.map(a => a.category))]; }
