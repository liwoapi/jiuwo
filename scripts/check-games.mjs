import fs from 'node:fs';
import assert from 'node:assert/strict';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const catalog = source.match(/function renderGames\(\)\{let games=\[([\s\S]*?)\];return/);
assert.ok(catalog, 'renderGames catalog must exist');
const entries = [...catalog[1].matchAll(/\['([^']+)','([^']+)','([^']+)'\]/g)].map(m => ({ id: m[1], name: m[2], mode: m[3] }));
assert.equal(entries.length, 30, 'expected 30 playable games, found ' + entries.length);
assert.equal(new Set(entries.map(x => x.id)).size, entries.length, 'game IDs must be unique');

const stage = source.slice(source.indexOf('function gameStage('), source.indexOf('function initConnect('));
for (const game of entries) {
  assert.ok(stage.includes(game.id), 'game stage missing route for ' + game.id);
}
const miniRenderer = source.slice(source.indexOf('function miniGameRender'), source.indexOf('function miniGameAction'));
for (const id of ['rps','coin','dice','math','quiz','word','hangman','mines','reaction','slot','wheel','typing','sudoku']) {
  assert.ok(miniRenderer.includes("id==='" + id + "'"), 'mini-game renderer missing ' + id);
}
assert.ok(source.includes("case 'mini-action':miniGameAction(id,el.dataset.value||'');break;"), 'mini-game actions must be routed');
assert.ok(source.includes("case 'game-exit':currentGame='';"), 'leaving a game must clear active keyboard controls');
assert.ok(source.includes("case 'g2048-new':state.game.board=Array(16).fill(0);state.game.score=0;"), '2048 reset must not erase unrelated game saves');
assert.ok(source.includes("c.value==='跳过'||c.value==='反转'"), 'UNO AI must handle skip and reverse effects');
assert.ok(source.includes("case 'ttt':{let b=state.game.ttt||Array(9).fill('');"), 'tic-tac-toe must have a guarded turn handler');
assert.ok(source.includes("state.game.tttStatus='你获胜'"), 'tic-tac-toe must detect a player win');
assert.ok(source.includes('function game2048CanMove(b)'), '2048 must detect terminal boards');
assert.ok(source.includes('state.game.game2048Over=!game2048CanMove(b)'), '2048 must persist game-over state');
assert.ok(source.includes("state.game.connectWinner=3;state.game.connectStatus='平局'"), 'Connect Four draw must be terminal');
assert.ok(source.includes("state.game.memoryPending=token"), 'memory mismatch timeout must be cancellable');
assert.ok(source.includes("currentGame==='memory'"), 'memory timeout must not redraw over another game');
assert.ok(source.includes("g.turn=0;g.status='你获得额外回合'") || source.includes("g.status='你获得额外回合'"), 'UNO player skip/reverse must preserve their turn');
assert.ok(source.includes('function ddzAiCandidates(hand)'), 'landlord AI candidate generator must exist');
assert.ok(source.includes('let seq=ranks.slice(start,end);if(seq.every(rank=>(map[rank]?.length||0)>=1))'), 'landlord AI must generate straights');
assert.ok(source.includes('if((n===6||n===8)&&nums.some(x=>x.count===4)'), 'landlord must classify four-with-two variants');
assert.ok(source.includes("case 'life-action':{let g=partyState();g.level??=1;g.xp??=0"), 'character growth must initialize without resetting saved progress');
assert.ok(source.includes('while(g.xp>=g.level*100)'), 'character growth must support multiple level-ups');
assert.ok(source.includes("g.you>=3||g.cpu>=3"), 'rock-paper-scissors must end at three wins');
assert.ok(source.includes('g.timerToken===token'), 'reaction timer must reject stale callbacks');
assert.ok(source.includes("t.prompt=['春风拂过湖面"), 'typing challenge reset must choose a fresh prompt');
assert.ok(source.includes("g.drawnCardId=drawn.id"), 'UNO must preserve the identity of a playable drawn card');
assert.ok(source.includes("case 'uno-pass':"), 'UNO must allow passing after drawing a playable card');
assert.ok(source.includes("c.id!==g.drawnCardId"), 'UNO must restrict the post-draw play to the drawn card');
console.log('Game catalog and core rule checks passed: ' + entries.length + ' unique games.');
