const gameNames = {ttt:"井字棋", "2048":"2048", memory:"记忆翻牌", guess:"猜数字", connect4:"四子棋", othello:"黑白棋"};
const uid=()=>crypto.randomUUID();
const win3=b=>[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(line=>b[line[0]]&&b[line[0]]===b[line[1]]&&b[line[1]]===b[line[2]]);
const gameOver3=b=>win3(b)||b.every(Boolean);
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function createGame(type){
 if(type==="ttt")return {type,board:Array(9).fill(""),turn:"X",over:false,result:""};
 if(type==="2048"){const g={type,board:Array(16).fill(0),score:0,over:false};spawn2048(g);spawn2048(g);return g;}
 if(type==="memory"){const faces=shuffle(["✿","☾","♡","♢","☀","♫","❀","✦", "✿","☾","♡","♢","☀","♫","❀","✦"]);return {type,cards:faces.map((face,i)=>({id:i,face,open:false,done:false})),moves:0,over:false,first:null};}
 if(type==="guess")return {type,target:Math.floor(Math.random()*100)+1,attempts:0,history:[],over:false};
 if(type==="connect4")return {type,board:Array(42).fill(""),turn:"R",over:false,result:""};
 if(type==="othello"){const board=Array(64).fill("");board[27]="W";board[28]="B";board[35]="B";board[36]="W";return {type,board,turn:"B",over:false,result:""};}
 return null;
}
function spawn2048(g){const blanks=g.board.map((v,i)=>v?null:i).filter(v=>v!==null);if(blanks.length)g.board[blanks[Math.floor(Math.random()*blanks.length)]]=Math.random()<.9?2:4;}
function compressLine(line){const a=line.filter(Boolean),out=[];let gain=0;for(let i=0;i<a.length;i++){if(a[i]===a[i+1]){out.push(a[i]*2);gain+=a[i]*2;i++;}else out.push(a[i]);}while(out.length<4)out.push(0);return {out,gain};}
function move2048(g,dir){const before=g.board.join(",");let gain=0;for(let n=0;n<4;n++){let ids=dir==="left"?[0,1,2,3].map(x=>n*4+x):dir==="right"?[3,2,1,0].map(x=>n*4+x):dir==="up"?[0,1,2,3].map(x=>x*4+n):[3,2,1,0].map(x=>x*4+n);const r=compressLine(ids.map(i=>g.board[i]));gain+=r.gain;ids.forEach((id,k)=>g.board[id]=r.out[k]);}if(g.board.join(",")!==before){g.score+=gain;spawn2048(g);}g.over=!g.board.some((v,i)=>!v||[1, -1, 4, -4].some(d=>{let j=i+d;return j>=0&&j<16&&((Math.abs(d)===1&&Math.floor(j/4)===Math.floor(i/4))||Math.abs(d)===4)&&g.board[j]===v;}));}
function connectWinner(b){for(let r=0;r<6;r++)for(let c=0;c<7;c++){const v=b[r*7+c];if(!v)continue;for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){let ok=true;for(let k=1;k<4;k++){let rr=r+dr*k,cc=c+dc*k;if(rr<0||rr>=6||cc<0||cc>=7||b[rr*7+cc]!==v){ok=false;break;}}if(ok)return v;}}return b.every(Boolean)?"draw":"";}
function legalOthello(b,player){const opp=player==="B"?"W":"B",moves=[];for(let i=0;i<64;i++){if(b[i])continue;let r=Math.floor(i/8),c=i%8,flips=[];for(const [dr,dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]){let rr=r+dr,cc=c+dc,line=[];while(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===opp){line.push(rr*8+cc);rr+=dr;cc+=dc;}if(line.length&&rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===player)flips.push(...line);}if(flips.length)moves.push({index:i,flips});}return moves;}
function playOthello(g,index){const move=legalOthello(g.board,g.turn).find(x=>x.index===index);if(!move)return false;g.board[index]=g.turn;move.flips.forEach(i=>g.board[i]=g.turn);g.turn=g.turn==="B"?"W":"B";let legal=legalOthello(g.board,g.turn);if(!legal.length){g.turn=g.turn==="B"?"W":"B";legal=legalOthello(g.board,g.turn);}if(!legal.length){g.over=true;const b=g.board.filter(x=>x==="B").length,w=g.board.filter(x=>x==="W").length;g.result=b===w?"平局":b>w?"黑棋胜":"白棋胜";}return true;}
export function applyGameAction(g,action,value){
 if(!g)return g;
 if(g.type==="ttt"&&action==="cell"&&!g.over&&g.turn==="X"&&!g.board[value]){g.board[value]="X";if(gameOver3(g.board)){g.over=true;g.result=win3(g.board)?"你赢了":"平局";}else{g.turn="O";const legal=g.board.map((v,i)=>v?"":i).filter(x=>x!=="");if(legal.length){g.board[legal[Math.floor(Math.random()*legal.length)]]="O";if(gameOver3(g.board)){g.over=true;g.result=win3(g.board)?"AI 获胜":"平局";}else g.turn="X";}}}
 if(g.type==="2048"&&action==="move"&&!g.over)move2048(g,value);
 if(g.type==="memory"&&action==="flip"&&!g.over){const c=g.cards.find(x=>x.id===value);if(!c||c.done||c.open)return g;const opened=g.cards.filter(x=>x.open&&!x.done);if(opened.length===2){opened.forEach(x=>x.open=false);g.first=null;}c.open=true;if(!g.first){g.first=c.id;}else{const first=g.cards.find(x=>x.id===g.first);g.moves++;if(first&&first.face===c.face){first.done=true;c.done=true;}g.first=null;if(g.cards.every(x=>x.done))g.over=true;}}
 if(g.type==="guess"&&action==="guess"&&!g.over){const n=Number(value);if(Number.isInteger(n)&&n>=1&&n<=100){g.attempts++;g.history.unshift({n,result:n===g.target?"猜中了":n<g.target?"再大一点":"再小一点"});if(n===g.target)g.over=true;}}
 if(g.type==="connect4"&&action==="column"&&!g.over){const col=Number(value);if(col>=0&&col<7){for(let r=5;r>=0;r--){let i=r*7+col;if(!g.board[i]){g.board[i]=g.turn;const w=connectWinner(g.board);if(w){g.over=true;g.result=w==="draw"?"平局":(w==="R"?"红方":"黄方")+"获胜";}else g.turn=g.turn==="R"?"Y":"R";break;}}}}
 if(g.type==="othello"&&action==="cell"&&!g.over)playOthello(g,Number(value));
 return g;
}
export function renderGame(g){
 if(!g)return '<div class="empty-state">选择一款游戏开始。</div>';
 let html='<div class="game-active-head"><b>'+gameNames[g.type]+'</b><button class="small-button" data-action="back-games">返回列表</button></div>';
 if(g.type==="ttt")html+='<p class="hint">'+(g.over?g.result:(g.turn==="X"?"你的回合":"AI 回合"))+'</p><div class="game-board ttt-board">'+g.board.map((v,i)=>'<button class="game-cell" data-game-cell="'+i+'" '+(v||g.over?"disabled":"")+'>'+v+'</button>').join("")+'</div>';
 if(g.type==="2048")html+='<p class="hint">分数 '+g.score+' · '+(g.over?"游戏结束":"滑动或使用方向按钮")+'</p><div class="game-board" id="game-2048" style="grid-template-columns:repeat(4,1fr)">'+g.board.map(v=>'<div class="game-cell '+(v?"filled":"")+'">'+(v||"")+'</div>').join("")+'</div><div class="game-control-row">'+["left","up","down","right"].map((d,i)=>'<button class="small-button" data-game-move="'+d+'">'+["←","↑","↓","→"][i]+'</button>').join("")+'</div>';
 if(g.type==="memory")html+='<p class="hint">步数 '+g.moves+' · 已配对 '+g.cards.filter(x=>x.done).length/2+'/8</p><div class="memory-board">'+g.cards.map(c=>'<button class="memory-card '+(c.open||c.done?"opened":"")+'" data-game-cell="'+c.id+'">'+(c.open||c.done?c.face:"?")+'</button>').join("")+'</div>';
 if(g.type==="guess")html+='<p class="hint">猜一个 1–100 的数字。'+(g.over?"完成！正确答案是 "+g.target:"")+'</p><div class="row"><input id="guess-value" class="field" type="number" min="1" max="100" placeholder="输入数字"><button class="primary-button" data-action="submit-guess">提交</button></div><div class="stack">'+g.history.map(x=>'<div class="list-item">'+x.n+'：'+x.result+'</div>').join("")+'</div>';
 if(g.type==="connect4")html+='<p class="hint">'+(g.over?g.result:(g.turn==="R"?"红方":"黄方")+"回合，双方轮流操作")+'</p><div class="game-board connect-board" style="grid-template-columns:repeat(7,1fr)">'+g.board.map((v,i)=>'<button class="game-cell" data-game-col="'+(i%7)+'" style="border-radius:50%;font-size:16px" '+(v||g.over?"disabled":"")+'>'+(v==="R"?"●":v==="Y"?"○":"")+'</button>').join("")+'</div>';
 if(g.type==="othello")html+='<p class="hint">'+(g.over?g.result:(g.turn==="B"?"黑棋":"白棋")+"回合")+' · 黑 '+g.board.filter(x=>x==="B").length+' : 白 '+g.board.filter(x=>x==="W").length+'</p><div class="game-board" style="grid-template-columns:repeat(8,1fr);gap:3px;background:#a9c6b3">'+g.board.map((v,i)=>'<button class="game-cell" data-game-cell="'+i+'" style="font-size:13px;padding:0;background:'+(v==="B"?"#282630":v==="W"?"#fff":"#c5dbc9")+';border-radius:3px" '+(v||g.over?"disabled":"")+'>'+(v?"●":"")+'</button>').join("")+'</div>';
 html+='<div class="game-control-row"><button class="secondary-button" data-action="restart-game">重新开始</button></div>';
 return html;
}
export { gameNames };
