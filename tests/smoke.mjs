import { chromium } from 'playwright';
// Regression coverage: story graph, isolated AU worldlines, session branching, Canon approval, rollback and Persona privacy.

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('https://esm.sh/**', route => route.fulfill({
  status: 200,
  contentType: 'text/javascript',
  body: `
    export function createClient() {
      const builder = {
        select(){ return this }, eq(){ return this }, order(){ return this }, in(){ return this },
        maybeSingle: async()=>({data:null,error:null}), single: async()=>({data:null,error:null}),
        insert: async()=>({data:null,error:null}), update(){return this}
      };
      return {
        auth:{
          onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},
          getSession:async()=>({data:{session:null},error:null}),
          signOut:async()=>({error:null}),
          signInWithPassword:async()=>({error:new Error('mock auth')}),
          signUp:async()=>({error:new Error('mock auth')})
        },
        from(){return Object.create(builder)},
        storage:{from(){return {upload:async()=>({error:null}),list:async()=>({data:[],error:null}),download:async()=>({data:new Blob(),error:null})}}},
        channel(){let sync=null,tracked=null;return {on(event,filter,cb){if(event==='presence'&&filter?.event==='sync')sync=cb;return this},subscribe(cb){Promise.resolve().then(()=>cb('SUBSCRIBED'));return this},async track(p){tracked=p;if(sync)sync();return 'ok'},presenceState(){return tracked?{[tracked.id]:[tracked],guest:[{id:'mock-guest',name:'远端玩家',host:false}]}:{}},async send(){return 'ok'}}},
        removeChannel(){}
      };
    }
  `
}));
await page.route('https://fonts.googleapis.com/**', route => route.abort());
await page.route('https://fonts.gstatic.com/**', route => route.abort());
await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#homePages .home-page');

if (await page.locator('#homePages .home-page').count() !== 3) throw new Error('Expected three initial desktop pages');

await page.locator('[data-app="characters"]').first().click();
await page.locator('[data-action="create-role"]').click();
await page.locator('#rName').fill('测试角色');
await page.locator('#rDesc').fill('一个用于自动化验收的角色设定。');
await page.locator('[data-action="save-role"]').click();
await page.waitForSelector('[data-action="role-chat-main"]');

await page.locator('[data-action="role-world"]').click();
await page.locator('[data-action="world-add"]').click();
await page.locator('#worldTitle').fill('测试节点');
await page.locator('#worldBody').fill('节点内容');
await page.locator('[data-action="world-save"]').click();
if (!(await page.locator('#appContent').innerText()).includes('测试节点')) throw new Error('World-tree node was not rendered');

await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="persona"]').click();
const defaultPersonaId = await page.locator('[data-action="persona-activate"]').first().getAttribute('data-id');
await page.locator('[data-action="persona-new"]').click();
await page.locator('#personaName').fill('旅行身份');
await page.locator('#personaNickname').fill('小旅');
await page.locator('#personaIntro').fill('喜欢旅行与城市观察。');
await page.locator('#personaPreferences').fill('喜欢安静');
await page.locator('#personaBoundaries').fill('不接受冒犯式称呼');
await page.locator('#personaPronouns').fill('你');
await page.locator('#personaVoice').fill('平静、简洁');
await page.locator('[data-action="persona-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('[data-action="persona-edit"]').length === 2);
const travelPersonaId = await page.locator('[data-action="persona-activate"]').nth(1).getAttribute('data-id');
await page.locator('[data-action="persona-edit"][data-id="' + travelPersonaId + '"]').click();
await page.locator('#personaPreferences').fill('喜欢热闹');
await page.locator('[data-action="persona-save"]').click();
await page.locator('[data-action="persona-activate"][data-id="' + travelPersonaId + '"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('喜欢热闹'));
await page.locator('[data-action="persona-history"][data-id="' + travelPersonaId + '"]').click();
await page.locator('[data-action="persona-compare"][data-id="' + travelPersonaId + '"]').click();
if (!(await page.locator('#dialog').innerText()).includes('喜欢安静')) throw new Error('Persona version comparison did not show the previous value');
await page.locator('[data-action="close-dialog"]').click();
await page.locator('[data-action="persona-history"][data-id="' + travelPersonaId + '"]').click();
await page.locator('[data-action="persona-restore"][data-id="' + travelPersonaId + '"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('喜欢安静'));
await page.locator('[data-action="persona-activate"][data-id="' + travelPersonaId + '"]').click();

await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="characters"]').click();
await page.locator('[data-action="open-role"]').first().click();
await page.waitForSelector('[data-action="role-persona-access"]');
await page.locator('[data-action="role-persona-access"]').click();
await page.locator('#personaAccessEnabled').check();
await page.locator('#personaAccessFields').selectOption(['nickname']);
await page.locator('[data-action="role-persona-access-save"]').click();
await page.locator('[data-action="role-persona-bind"][data-id="main"]').click();
await page.locator('#personaBindId').selectOption(travelPersonaId);
await page.locator('[data-action="role-persona-bind-save"]').click();
await page.locator('[data-action="role-persona-bind"][data-id="private"]').click();
await page.locator('#personaBindId').selectOption(defaultPersonaId);
await page.locator('[data-action="role-persona-bind-save"]').click();
await page.locator('[data-action="role-chat-main"]').click();
await page.locator('#roleChatText').fill('请记住我的主线身份。');
await page.locator('#roleChatForm button.primary').click();
await page.waitForFunction(() => JSON.parse(localStorage.getItem('jiuwo_v2_data') || '{}').personaAccessLogs?.length >= 1);
const mainPersonaLog = await page.evaluate(() => JSON.parse(localStorage.getItem('jiuwo_v2_data') || '{}').personaAccessLogs.at(-1));
if (mainPersonaLog.personaName !== '旅行身份' || mainPersonaLog.kind !== 'main' || mainPersonaLog.fields.join(',') !== 'nickname') throw new Error('Main chat Persona binding or field-level permission failed');
await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="characters"]').click();
await page.locator('[data-action="open-role"]').first().click();
await page.locator('[data-action="role-chat-private"]').click();
await page.locator('#roleChatText').fill('请记住我的私人身份。');
await page.locator('#roleChatForm button.primary').click();
await page.waitForFunction(() => JSON.parse(localStorage.getItem('jiuwo_v2_data') || '{}').personaAccessLogs?.length >= 2);
const personaLogs = await page.evaluate(() => JSON.parse(localStorage.getItem('jiuwo_v2_data') || '{}').personaAccessLogs);
if (!personaLogs.some(log => log.personaName === '默认身份' && log.kind === 'private') || !personaLogs.some(log => log.personaName === '旅行身份' && log.kind === 'main')) throw new Error('Main/private Persona isolation failed');


await page.locator('#navHome').click();
await page.locator('[data-action="add-page"]').click();
if (await page.locator('#homePages .home-page').count() !== 4) throw new Error('Desktop page add did not work');

await page.locator('[data-action="add-widget"]').first().click();
await page.locator('[data-action="widget-choice"][data-id="clock"]').click();
await page.locator('[data-action="add-widget"]').first().click();
await page.locator('[data-action="widget-choice"][data-id="calendar"]').click();
if (await page.locator('#homePages .home-page').first().locator('.widget').count() < 2) throw new Error('Multiple desktop widgets did not render');
await page.locator('#homePages .home-page').first().locator('[data-widget]').first().locator('[data-action="edit-widget"]').click();
await page.locator('#widgetSize').selectOption('wide');
await page.locator('[data-action="widget-save"]').click();
if (await page.locator('#homePages .home-page').first().locator('.widget.wide-widget').count() < 1) throw new Error('Desktop widget width preset did not apply');
await page.locator('[data-action="add-widget"]').first().click();
await page.locator('[data-action="widget-choice"][data-id="note"]').click();
await page.locator('#homePages .home-page').first().locator('.widget[data-widget]').last().locator('[data-action="edit-widget"]').click();
await page.locator('#widgetSize').selectOption('tall');
await page.locator('[data-action="widget-save"]').click();
if (await page.locator('#homePages .home-page').first().locator('.widget.tall-widget').count() < 1) throw new Error('Note widget size preset did not apply');

await page.locator('[data-action="add-widget"]').first().click();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0a8AAAAASUVORK5CYII=', 'base64');
let chooser = page.waitForEvent('filechooser');
await page.locator('[data-action="widget-choice"][data-id="photo"]').click();
await (await chooser).setFiles({name:'one.png',mimeType:'image/png',buffer:png});
await page.locator('#homePages .home-page').first().locator('.widget.photo [data-action="edit-widget"]').last().click();
chooser = page.waitForEvent('filechooser');
await page.locator('[data-action="widget-photo"]').click();
await (await chooser).setFiles({name:'two.png',mimeType:'image/png',buffer:png});
await page.locator('#homePages .home-page').first().locator('.widget.photo [data-action="edit-widget"]').last().click();
await page.locator('#widgetPhotoIds').selectOption([{label:'one.png'},{label:'two.png'}]);
await page.locator('#widgetPhotoLayout').selectOption('collage');
await page.locator('[data-action="widget-save"]').click();
if (await page.locator('#homePages .home-page').first().locator('.photo-widget-grid.collage img').count() !== 2) throw new Error('Photo collage widget did not render two images');



await page.locator('.profile-dot').first().click();
await page.waitForSelector('#appDrawer');
await page.locator('#appDrawer [data-app="calculator"]').click();
await page.waitForSelector('#calcDisplay');
await page.locator('[data-action="calc"][data-key="7"]').click();
await page.locator('[data-action="calc"][data-key="+"]').click();
await page.locator('[data-action="calc"][data-key="5"]').click();
await page.locator('[data-action="calc"][data-key="="]').click();
if ((await page.locator('#calcDisplay').innerText()).trim() !== '12') throw new Error('Calculator expected 12');

await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="games"]').click();
await page.locator('[data-action="online-game-create"]').click();
await page.waitForSelector('.online-room-head');
const roomCodeText = await page.locator('.online-room-head b').innerText();
if (!/房间 [A-Z0-9]{10}/.test(roomCodeText)) throw new Error('Online game room did not generate an invite code');
if (await page.locator('[data-action="online-game-copy"]').count() !== 1) throw new Error('Online game room is missing copy invite code action');
if (await page.locator('.online-tic-grid button:enabled').count() !== 9) throw new Error('Online game did not start after second player presence');
await page.locator('.online-tic-grid button').nth(0).click();
if ((await page.locator('.online-tic-grid').innerText()).trim().charAt(0) !== 'X') throw new Error('Online Tic Tac Toe move was not applied');
await page.locator('[data-action="online-game-reset"]').click();
if ((await page.locator('.online-tic-grid').innerText()).trim() !== '') throw new Error('Online game reset failed');

await page.locator('[data-action="online-game-leave"]').click();
if ((await page.locator('#onlineGameRoom').innerText()).trim() !== '') throw new Error('Online game room panel did not clear after leaving');

await page.locator('[data-action="start-game"][data-id="connect"]').click();
if (await page.locator('#gameStage .game-cell').count() !== 42) throw new Error('Connect Four board did not render');
await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="uno"]').click();
if (await page.locator('#gameStage .uno-hand button').count() !== 7) throw new Error('UNO should deal seven cards');
await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="life"]').click();
for (let i = 0; i < 10; i++) await page.locator('[data-action="life-action"][data-id="talk"]').click();
const lifeText = await page.locator('#gameStage').innerText();
if (!lifeText.includes('等级：2') || !lifeText.includes('亲密度：20')) throw new Error('Character growth did not persist across actions');
await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="rps"]').click();
await page.evaluate(() => { window.__originalRandom = Math.random; Math.random = () => 0; });
for (let i = 0; i < 3; i++) await page.locator('[data-action="mini-action"][data-id="rps"][data-value="paper"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('你赢得本场')) throw new Error('Rock-paper-scissors best-of-three did not finish');
await page.evaluate(() => { Math.random = window.__originalRandom; delete window.__originalRandom; });
await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="typing"]').click();
const typingPrompt = await page.locator('#typingPrompt').innerText();
await page.locator('#miniAnswer').fill(typingPrompt);
await page.locator('[data-action="mini-action"][data-id="typing"][data-value="submit"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('字/分钟')) throw new Error('Typing challenge speed metric missing');
await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="sudoku"]').click();
if (await page.locator('#gameStage .game-cell').count() !== 16) throw new Error('Mini Sudoku board should contain sixteen cells');
await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="mahjong"]').click();
if (await page.locator('#gameStage .mahjong-tile').count() !== 13) throw new Error('Mahjong practice should start with thirteen tiles');
await page.locator('[data-action="mahjong-draw"]').click();
if (await page.locator('#gameStage .mahjong-tile').count() !== 14) throw new Error('Mahjong draw should add a tile');
await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="turtle"]').click();
await page.locator('#turtleQuestion').fill('是不是通过电梯镜面反射观察身后的人？');
await page.locator('[data-action="turtle-ask"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('是')) throw new Error('Turtle soup yes answer failed');
await page.locator('#turtleQuestion').fill('他是不是幽灵？');
await page.locator('[data-action="turtle-ask"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('不是')) throw new Error('Turtle soup no answer failed');

await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="script"]').click();
await page.locator('#scriptCase').selectOption('0');
await page.locator('[data-action="script-start"]').click();
await page.locator('[data-action="script-clue"]').click();
await page.locator('[data-action="script-clue"]').click();
await page.locator('#scriptAccuse').selectOption({label:'修复师'});
await page.locator('[data-action="script-vote"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('推理正确')) throw new Error('Script mystery correct accusation failed');

await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="undercover"]').click();
await page.locator('#partyNames').fill('甲,乙,丙,丁');
await page.locator('#undercoverCount').selectOption('1');
await page.locator('[data-action="undercover-start"]').click();
for (let i = 0; i < 4; i++) {
  await page.locator('[data-action="undercover-reveal"]').click();
  if (!(await page.locator('#gameStage').innerText()).includes('你的身份是')) throw new Error('Undercover private role reveal failed');
  await page.locator('[data-action="undercover-next"]').click();
}
if (!(await page.locator('#gameStage').innerText()).includes('讨论与投票')) throw new Error('Undercover discussion phase did not start');
await page.locator('#undercoverEliminate').selectOption('甲');
await page.locator('[data-action="undercover-eliminate"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('剩余 3 人')) throw new Error('Undercover elimination did not update active players');

await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="werewolf"]').click();
await page.locator('#partyNames').fill('甲,乙,丙,丁,戊');
await page.locator('[data-action="role-game-start"][data-id="werewolf"]').click();
for (let i = 0; i < 5; i++) {
  await page.locator('[data-action="wolf-reveal"]').click();
  if (!(await page.locator('#gameStage').innerText()).includes('你的身份是')) throw new Error('Werewolf role handoff failed');
  await page.locator('[data-action="wolf-next"]').click();
}
if (!(await page.locator('#gameStage').innerText()).includes('夜')) throw new Error('Werewolf night phase did not start');
await page.locator('[data-action="wolf-night-resolve"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('白天')) throw new Error('Werewolf day phase did not start');
await page.locator('[data-action="wolf-day-eliminate"]').click();
const wolfAfterVote = await page.locator('#gameStage').innerText(); const wolfState = await page.evaluate(() => JSON.parse(localStorage.getItem('jiuwo_v2_data')||'{}').game?.partyGames?.werewolf); if (!/第 2 夜|获胜|游戏结束/.test(wolfAfterVote)) throw new Error('Werewolf elimination did not advance game state: '+wolfAfterVote+' STATE '+JSON.stringify(wolfState));

await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="avalon"]').click();
await page.locator('#partyNames').fill('甲,乙,丙,丁,戊');
await page.locator('[data-action="role-game-start"][data-id="avalon"]').click();
for (let i = 0; i < 5; i++) {
  await page.locator('[data-action="avalon-reveal"]').click();
  if (!(await page.locator('#gameStage').innerText()).includes('你的身份是')) throw new Error('Avalon role handoff failed');
  await page.locator('[data-action="avalon-next"]').click();
}
await page.locator('#avalonTeam').selectOption(['甲', '乙']);
await page.locator('[data-action="avalon-propose"]').click();
await page.locator('[data-action="avalon-approve"]').click();
await page.locator('[data-action="avalon-mission-success"]').click();
await page.locator('[data-action="avalon-mission-success"]').click();
if (!(await page.locator('#gameStage').innerText()).includes('第 2 次任务')) throw new Error('Avalon quest scoring did not advance to the second mission');

await page.locator('[data-action="game-exit"]').click();
await page.locator('[data-action="start-game"][data-id="chess"]').click();
if (await page.locator('#gameStage .xiang-square').count() !== 90) throw new Error('Xiangqi board should contain 90 points');


await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="settings"]').click();
await page.locator('[data-action="settings-section"][data-id="cloud"]').click();
await page.waitForSelector('#cloudEmail');
if (!(await page.locator('#settingsSection').innerText()).includes('云同步权限')) throw new Error('Cloud opt-in settings unavailable');


await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="social"]').click();
await page.locator('#postText').fill('自动化验收动态');
await page.locator('[data-action="publish-post"]').click();
if (!(await page.locator('#appContent').innerText()).includes('自动化验收动态')) throw new Error('Local social post was not published');

await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="calendar"]').click();
await page.locator('[data-action="event-add"]').click();
await page.locator('#eventTitle').fill('验收日程');
await page.locator('#eventDate').fill('2026-12-18');
await page.locator('#eventNote').fill('日历持久化检查');
await page.locator('[data-action="event-save"]').click();
if (!(await page.locator('#appContent').innerText()).includes('验收日程')) throw new Error('Calendar event was not saved');

await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="story"]').click();
await page.locator('[data-action="story-new"]').click();
await page.locator('#storyTitle').fill('剧情工坊验收');
await page.locator('#storySummary').fill('验证场景图、变量分支、任务依赖与时间线。');
await page.locator('[data-action="story-save"]').click();
await page.waitForSelector('#storyCanvas');
await page.locator('[data-action="story-scene-add"]').click();
await page.locator('#storySceneTitle').fill('起始场景');
await page.locator('#storySceneBody').fill('主角抵达旧车站，发现一封信。');
await page.locator('#storySceneParticipants').fill('主角,引路人');
await page.locator('[data-action="story-scene-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('.story-node').length === 1);
await page.locator('[data-action="story-scene-add"]').click();
await page.locator('#storySceneTitle').fill('隐藏结局');
await page.locator('#storySceneBody').fill('信件揭开了失踪事件的真相。');
await page.locator('#storySceneKind').selectOption('ending');
await page.locator('[data-action="story-scene-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('.story-node').length === 2);
await page.locator('[data-action="story-var-add"]').click();
await page.locator('#storyVarKey').fill('trust');
await page.locator('#storyVarValue').fill('2');
await page.locator('[data-action="story-var-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('#appContent .story-editor .item').length > 0);
await page.locator('[data-action="story-var-add"]').click();
await page.locator('#storyVarKey').fill('clue');
await page.locator('#storyVarValue').fill('key');
await page.locator('[data-action="story-var-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('#appContent .story-editor').length === 1);
await page.locator('.story-node').first().locator('[data-action="story-link-add"]').click();
await page.locator('#storyLinkLabel').fill('查看信件');
await page.locator('#storyLinkCondition').fill("trust >= 2 && (clue == 'key' || trust > 9)");
await page.locator('#storyLinkEffectKey').fill('trust');
await page.locator('#storyLinkEffectOp').selectOption('+');
await page.locator('#storyLinkEffectValue').fill('1');
await page.locator('[data-action="story-link-save"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('起始场景 → 隐藏结局'));
if (!(await page.locator('#appContent').innerText()).includes('起始场景 → 隐藏结局')) throw new Error('Story scene link was not created');
if (await page.locator('#storyCanvas svg > path').count() !== 1) throw new Error('Story graph connector was not drawn');
await page.locator('.story-node').nth(1).locator('[data-action="story-link-add"]').click();
await page.locator('#storyLinkLabel').fill('回到起点');
await page.locator('[data-action="story-link-save"]').click();
await page.waitForFunction(() => {
  const saved = JSON.parse(localStorage.getItem('jiuwo_v2_data') || '{}').stories?.find(story => story.title === '剧情工坊验收');
  return saved?.links?.length === 2;
});
await page.waitForFunction(() => document.querySelectorAll('#storyCanvas svg > path').length === 2);
await page.locator('[data-action="story-run"]').click();
await page.locator('[data-action="story-choice"]').click();
await page.waitForFunction(() => document.querySelector('.story-runtime')?.innerText.includes('trust=3'));
const storyRuntime = await page.locator('.story-runtime').innerText();
if (!storyRuntime.includes('隐藏结局') || !storyRuntime.includes('trust=3')) throw new Error('Story condition/effect runtime failed');
for (let i = 0; i < 5; i++) await page.locator('[data-action="story-choice"]').click();
if (!(await page.locator('#toast').innerText()).includes('循环保护')) throw new Error('Story branch loop protection did not stop repeated scene visits');
await page.locator('[data-action="story-stop"]').click();
await page.locator('[data-action="story-task-add"]').first().click();
await page.locator('#storyTaskTitle').fill('完成初稿');
await page.locator('[data-action="story-task-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('[data-action="story-task-toggle"]').length === 1);
await page.locator('[data-action="story-task-add"]').first().click();
await page.locator('#storyTaskTitle').fill('编辑定稿');
await page.locator('#storyTaskDeps').selectOption({label:'完成初稿'});
await page.locator('[data-action="story-task-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('[data-action="story-task-toggle"]').length === 2);
if (!(await page.locator('[data-action="story-task-toggle"]').nth(1).isDisabled())) throw new Error('Story task dependency was not enforced');
await page.locator('[data-action="story-task-toggle"]').first().click();
await page.waitForFunction(() => !document.querySelectorAll('[data-action="story-task-toggle"]')[1].disabled);
if (await page.locator('[data-action="story-task-toggle"]').nth(1).isDisabled()) throw new Error('Dependent task did not unlock after prerequisite completion');
await page.locator('[data-action="story-task-toggle"]').nth(1).click();
await page.waitForFunction(() => document.querySelectorAll('[data-action="story-task-toggle"]').length === 2);
await page.locator('[data-action="story-task-toggle"]').first().click();
await page.waitForFunction(() => document.querySelectorAll('[data-action="story-task-toggle"]')[1]?.disabled);
if (!(await page.locator('#appContent').innerText()).includes('等待前置任务')) throw new Error('Dependent task did not roll back when prerequisite was reopened');
await page.locator('[data-action="story-event-add"]').first().click();
await page.locator('#storyEventTitle').fill('车站相遇');
await page.locator('#storyEventDesc').fill('主角与引路人第一次见面。');
await page.locator('[data-action="story-event-save"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('车站相遇'));
if (!(await page.locator('#appContent').innerText()).includes('车站相遇')) throw new Error('Story timeline event was not saved');

await page.locator('[data-action="story-worldline-add"]').click();
await page.locator('#storyWorldlineName').fill('平行世界 AU');
await page.locator('#storyWorldlineType').selectOption('AU');
await page.locator('[data-action="story-worldline-save"]').click();
await page.waitForFunction(() => document.querySelectorAll('[data-action="story-worldline-select"]').length === 2);
await page.locator('[data-action="story-var-edit"][data-id="trust"]').click();
await page.locator('#storyVarValue').fill('99');
await page.locator('[data-action="story-var-save"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('99'));
await page.locator('[data-action="story-worldline-select"]').first().click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('trust'));
if (!(await page.locator('#appContent').innerText()).includes('2')) throw new Error('AU variables leaked into the mainline world');

await page.locator('[data-action="story-continuity-edit"]').click();
await page.locator('#storyContinuityAge').fill('29');
await page.locator('#storyContinuityDate').fill('2026-12-18');
await page.locator('#storyContinuityLocation').fill('上海');
await page.locator('#storyContinuityInjuries').fill('左臂轻伤');
await page.locator('#storyContinuityItems').fill('旧车票、钥匙');
await page.locator('[data-action="story-continuity-save"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('旧车票、钥匙'));

await page.locator('[data-action="story-proposal-add"]').click();
await page.locator('#storyProposalTitle').fill('主线确认事件');
await page.locator('#storyProposalContent').fill('主角正式收到那封信。');
await page.locator('[data-action="story-proposal-save"]').click();
await page.waitForFunction(() => document.querySelector('[data-action="story-proposal-confirm"]') !== null);
if ((await page.locator('#appContent').innerText()).includes('Canon\n主线确认事件')) throw new Error('Unconfirmed proposal was written to Canon automatically');
await page.locator('[data-action="story-proposal-confirm"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('主线确认事件'));
await page.locator('[data-action="story-proposal-add"]').click();
await page.locator('#storyProposalTitle').fill('主线确认事件');
await page.locator('#storyProposalContent').fill('与既有事件冲突的另一种版本。');
await page.locator('[data-action="story-proposal-save"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('Canon 冲突待处理'));
await page.locator('[data-action="story-proposal-confirm"]').click();
if (!(await page.locator('#dialog').innerText()).includes('Canon 冲突提醒')) throw new Error('Canon conflict warning was not shown');
await page.locator('[data-action="close-dialog"]').click();
if (!(await page.locator('#appContent').innerText()).includes('Canon 冲突待处理')) throw new Error('Cancelling a Canon conflict should leave the proposal pending');
await page.locator('[data-action="story-checkpoint-create"]').click();
await page.locator('#storyCheckpointTitle').fill('Canon确认后检查点');
await page.locator('[data-action="story-checkpoint-save"]').click();
await page.waitForFunction(() => document.querySelector('[data-action="story-checkpoint-rollback"]') !== null);
await page.locator('[data-action="story-var-edit"][data-id="trust"]').click();
await page.locator('#storyVarValue').fill('88');
await page.locator('[data-action="story-var-save"]').click();
await page.locator('[data-action="story-checkpoint-rollback"]').click();
await page.locator('[data-action="story-checkpoint-rollback-confirm"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('trust'));
if (!(await page.locator('#appContent').innerText()).includes('2')) throw new Error('Story checkpoint rollback did not restore the saved variable state');
await page.locator('[data-action="story-worldline-select"]').nth(1).click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('99'));
if (!(await page.locator('#appContent').innerText()).includes('99')) throw new Error('Checkpoint rollback did not preserve isolated AU variables');
await page.locator('[data-action="story-worldline-select"]').first().click();

await page.locator('[data-action="story-session-add"]').click();
await page.locator('#storySessionTitle').fill('主线会话');
await page.locator('#storySessionType').selectOption('main');
await page.locator('#storySessionRole').selectOption({label:'测试角色'});
await page.locator('[data-action="story-session-save"]').click();
await page.waitForFunction(() => document.querySelector('[data-action="story-session-open"]') !== null);
const mainSessionId = await page.locator('[data-action="story-session-open"]').first().getAttribute('data-id');
await page.locator('[data-action="story-session-open"]').first().click();
await page.locator('[data-action="story-session-message-add"]').click();
await page.locator('#storyMessageText').fill('主线分支起点');
await page.locator('[data-action="story-session-message-save"]').click();
await page.waitForFunction(() => document.querySelector('[data-action="story-session-branch-message"]') !== null);
await page.locator('[data-action="story-session-branch-message"]').last().click();
await page.waitForFunction(() => document.querySelectorAll('[data-action="story-session-open"]').length === 2);
await page.locator('[data-action="story-session-message-add"]').click();
await page.locator('#storyMessageText').fill('平行分支新增剧情');
await page.locator('[data-action="story-session-message-save"]').click();
await page.waitForFunction(() => document.querySelector('[data-action="story-session-merge"]') !== null);
const branchSessionId = await page.locator('[data-action="story-session-open"]').nth(1).getAttribute('data-id');
await page.locator('[data-action="story-session-compare"][data-id="' + branchSessionId + '"]').click();
await page.locator('#storyCompareOther').selectOption(mainSessionId);
await page.locator('[data-action="story-session-compare-confirm"]').click();
if (!(await page.locator('#dialog').innerText()).includes('共同前缀') || !(await page.locator('#dialog').innerText()).includes('平行分支新增剧情')) throw new Error('Story session comparison did not show the divergent branch');
await page.locator('[data-action="close-dialog"]').click();
await page.locator('[data-action="story-session-merge"]').click();
const preMerge = await page.evaluate(() => JSON.parse(localStorage.getItem('jiuwo_v2_data') || '{}').stories.find(story => story.title === '剧情工坊验收').sessions);
const sourceBeforeMerge = preMerge.find(session => session.id === mainSessionId);
if (sourceBeforeMerge?.messages.some(message => message.text === '平行分支新增剧情')) throw new Error('Branch content merged before explicit confirmation');
await page.locator('[data-action="story-session-merge-confirm"]').click();
await page.locator('[data-action="story-session-open"][data-id="' + mainSessionId + '"]').click();
await page.waitForFunction(() => document.querySelector('.story-session-detail')?.innerText.includes('平行分支新增剧情'));
if (!(await page.locator('.story-session-detail').innerText()).includes('平行分支新增剧情')) throw new Error('Explicit branch merge did not update the source session');
await page.locator('[data-action="story-session-archive"][data-id="' + mainSessionId + '"]').click();
if (!(await page.locator('#appContent').innerText()).includes('已归档')) throw new Error('Session archive state was not saved');
await page.locator('[data-action="story-session-archive"][data-id="' + mainSessionId + '"]').click();
await page.locator('[data-action="story-session-readonly"][data-id="' + mainSessionId + '"]').click();

for (const [type,title] of [['private','私聊会话'],['group','群聊会话'],['temporary','临时会话']]) {
  const before = await page.locator('[data-action="story-session-open"]').count();
  await page.locator('[data-action="story-session-add"]').click();
  await page.locator('#storySessionTitle').fill(title);
  await page.locator('#storySessionType').selectOption(type);
  if (type === 'private') { await page.locator('#storySessionRole').selectOption({label:'测试角色'}); await page.locator('#storySessionPersona').selectOption(defaultPersonaId); }
  await page.locator('[data-action="story-session-save"]').click();
  await page.waitForFunction(count => document.querySelectorAll('[data-action="story-session-open"]').length === count + 1, before);
}

await page.locator('[data-action="story-session-open"][data-id="' + mainSessionId + '"]').click();
if (!(await page.locator('[data-action="story-session-message-add"]').isDisabled())) throw new Error('Read-only session still allows editing');
await page.locator('[data-action="story-session-readonly"][data-id="' + mainSessionId + '"]').click();

await page.locator('[data-action="story-foreshadow-add"]').click();
await page.locator('#storyForeshadowTitle').fill('车票上的日期');
await page.locator('#storyForeshadowDesc').fill('后续揭示时间线错位。');
await page.locator('[data-action="story-foreshadow-save"]').click();
await page.waitForFunction(() => document.querySelector('[data-action="story-foreshadow-toggle"]') !== null);
await page.locator('[data-action="story-foreshadow-toggle"]').click();
if (!(await page.locator('#appContent').innerText()).includes('已回收')) throw new Error('Foreshadowing status did not update');
await page.locator('[data-action="story-arc-add"]').click();
await page.locator('#storyArcCharacter').fill('主角');
await page.locator('#storyArcStage').fill('接受真相');
await page.locator('#storyArcDesc').fill('从逃避转向承担。');
await page.locator('[data-action="story-arc-save"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('接受真相'));
await page.locator('[data-action="story-director-edit"]').click();
await page.locator('#storyDirectorViewpoint').fill('第三人称限知');
await page.locator('#storyDirectorNotes').fill('保持冷静克制的叙事节奏。');
await page.locator('#storyDirectorPreview').fill('下一幕：主角前往旧码头。');
await page.locator('[data-action="story-director-save"]').click();
await page.waitForFunction(() => document.querySelector('#appContent')?.innerText.includes('旧码头'));

await page.locator('.story-node-head').first().evaluate(handle => {
  const rect = handle.getBoundingClientRect();
  handle.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true,clientX:rect.left+40,clientY:rect.top+16,pointerId:1}));
  document.dispatchEvent(new PointerEvent('pointermove', {bubbles:true,clientX:rect.left+95,clientY:rect.top+70,pointerId:1}));
  document.dispatchEvent(new PointerEvent('pointerup', {bubbles:true,pointerId:1}));
});
await page.waitForFunction(() => document.querySelector('.story-node')?.getAttribute('style').includes('left:85px'));
if (!(await page.locator('.story-node').first().getAttribute('style')).includes('left:85px')) throw new Error('Story graph node drag did not update its position');


await page.locator('#navHome').click();
await page.locator('#navRecent').click();
await page.locator('[data-action="split-mode"]').click();
if (await page.locator('#splitApps iframe').count() !== 2) throw new Error('Split screen did not create two app instances');
await page.locator('#splitRatio').fill('60');
await page.locator('[data-action="split-swap"]').click();
await page.locator('[data-action="close-split"]').click();


await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="settings"]').click();
await page.locator('[data-action="settings-section"][data-id="language"]').click();
await page.locator('#languageTarget').selectOption('yue');
await page.locator('[data-action="language-save"]').click();
await page.locator('[data-action="settings-section"][data-id="language"]').click();
if (await page.locator('#languageTarget').inputValue() !== 'yue') throw new Error('Language target did not persist in settings');
await page.locator('[data-action="settings-section"][data-id="desktop"]').click();
await page.locator('#gridCols').selectOption('5');
await page.locator('[data-action="desktop-size-save"]').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="settings"]').click();
await page.locator('[data-action="settings-section"][data-id="desktop"]').click();
if (await page.locator('#gridCols').inputValue() !== '5') throw new Error('Desktop grid density did not persist in settings');
await page.locator('[data-action="settings-section"][data-id="api"]').click();
await page.locator('#apiBase').fill('https://api.example.invalid/v1');
await page.locator('#apiKey').fill('test-secret-key');
await page.locator('#apiModel').fill('test-model');
await page.locator('[data-action="api-save"]').click();
await page.locator('[data-action="settings-section"][data-id="data"]').click();
const downloadPromise = page.waitForEvent('download');
await page.locator('[data-action="backup-export"]').click();
const backupDownload = await downloadPromise;
const stream = await backupDownload.createReadStream();
const chunks = [];
for await (const chunk of stream) chunks.push(chunk);
const backupText = Buffer.concat(chunks).toString('utf8');
const backup = JSON.parse(backupText);
if (backup.state.settings.api.key !== '') throw new Error('Portable backup leaked the API key');
if (!backup.media || !Array.isArray(backup.media.photos) || !Array.isArray(backup.media.music) || !Array.isArray(backup.media.files)) throw new Error('Backup omitted media collections');
const savedStory = (backup.state.stories || []).find(story => story.title === '剧情工坊验收');
if (!savedStory || savedStory.scenes.length !== 2 || savedStory.links.length !== 2 || savedStory.tasks.length !== 2 || savedStory.events.length !== 1 || savedStory.sessions.length !== 5 || savedStory.sessions.find(session => session.title === '主线会话')?.personaId !== travelPersonaId || savedStory.sessions.find(session => session.title === '私聊会话')?.personaId !== defaultPersonaId || savedStory.worldlines.length !== 2 || savedStory.canon.length !== 1 || savedStory.checkpoints.length !== 1 || savedStory.foreshadowing.length !== 1 || savedStory.characterArcs.length !== 1) throw new Error('Story graph/session/worldline data was omitted from portable backup');
const savedPersonaRole = backup.state.roles.find(role => role.name === '测试角色');
if (!Array.isArray(backup.state.personas) || backup.state.personas.length !== 2 || (backup.state.personaAccessLogs || []).length < 2 || !savedPersonaRole?.personaAccess?.enabled || savedPersonaRole.personaAccess.fields.join(',') !== 'nickname' || savedPersonaRole.personaBindings.main !== travelPersonaId || savedPersonaRole.personaBindings.private !== defaultPersonaId) throw new Error('Persona profiles, access permissions or bindings were omitted from backup');

await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="social"]').click();
await page.locator('#postText').fill('恢复前临时动态');
await page.locator('[data-action="publish-post"]').click();
page.once('dialog', dialog => dialog.accept());
await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="settings"]').click();
await page.locator('[data-action="settings-section"][data-id="data"]').click();
await page.locator('#backupFile').setInputFiles({ name: 'jiuwo-test-backup.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
await page.waitForFunction(() => {
  const raw = localStorage.getItem('jiuwo_v2_data');
  if (!raw) return false;
  const state = JSON.parse(raw);
  return state.settings?.api?.key === 'test-secret-key' && !(state.posts || []).some(p => p.text === '恢复前临时动态');
});
if (await page.locator('#homePages .photo-widget-grid.collage img').count() !== 2) throw new Error('Photo collage did not survive backup restore');
await page.reload();
await page.waitForSelector('#homePages .photo-widget-grid.collage img');
if (await page.locator('#homePages .photo-widget-grid.collage img').count() !== 2) throw new Error('Photo collage did not survive a full reload');
await page.locator('#navHome').click();
await page.locator('.profile-dot').first().click();
await page.locator('#appDrawer [data-app="story"]').click();
await page.locator('[data-action="story-open"]').click();
await page.waitForSelector('#storyCanvas');
if (await page.locator('.story-node').count() !== 2 || await page.locator('#storyCanvas svg > path').count() !== 2 || await page.locator('[data-action="story-session-open"]').count() !== 5 || await page.locator('[data-action="story-worldline-select"]').count() !== 2) throw new Error('Story graph/session/worldline state did not survive backup restore and reload');

if (errors.length) throw new Error('Browser errors: ' + errors.join(' | '));
console.log('JIUWO smoke test passed: desktop pages, multi-widgets, roles, world tree, calculator, games and cloud opt-in UI.');
await browser.close();
