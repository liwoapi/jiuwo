import fs from 'node:fs';
import assert from 'node:assert/strict';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const start = source.indexOf('function messagesForRole(');
const end = source.indexOf('\nasync function translateText(', start);
assert.ok(start >= 0 && end > start, 'messagesForRole must exist');
const state = {
  personas: [
    { id: 'travel', name: '旅行身份', version: 2, nickname: '小旅', intro: 'private intro', preferences: 'quiet', boundaries: 'no insults', pronouns: '你', voice: 'calm' },
    { id: 'default', name: '默认身份', version: 1, nickname: '访客', intro: 'default intro', preferences: 'neutral', boundaries: 'private boundary', pronouns: '', voice: '' }
  ],
  activePersonaId: 'travel',
  personaAccessLogs: [],
  settings: { language: { chatLanguage: '普通话' } }
};
const save = () => {};
const uid = () => 'log-' + (state.personaAccessLogs.length + 1);
const messagesForRole = new Function('state', 'uid', 'save', source.slice(start, end) + ';return messagesForRole')(state, uid, save);
const role = {
  id: 'role-1', name: '测试角色', description: '角色设定', preferences: [], world: [], lore: [], memories: [],
  shared: false, mainMessages: [{ from: 'me', text: '你好', at: 1 }], privateMessages: [{ from: 'me', text: '晚安', at: 2 }],
  personaAccess: { enabled: true, fields: ['nickname'] },
  personaBindings: { main: 'travel', private: 'default' }
};
const main = messagesForRole(role, 'main')[0].content;
assert.ok(main.includes('称呼：小旅'), 'main chat must receive the bound Persona nickname');
assert.ok(!main.includes('private intro') && !main.includes('quiet') && !main.includes('no insults'), 'unselected Persona fields must not enter the prompt');
assert.equal(state.personaAccessLogs[0].personaId, 'travel');
assert.deepEqual(state.personaAccessLogs[0].fields, ['nickname']);

const privatePrompt = messagesForRole(role, 'private')[0].content;
assert.ok(privatePrompt.includes('称呼：访客'), 'private chat must use its own Persona binding');
assert.equal(state.personaAccessLogs[0].personaId, 'default');
assert.equal(state.personaAccessLogs[0].kind, 'private');

const deniedRole = { ...role, id: 'role-2', name: '未授权角色', personaAccess: { enabled: false, fields: [] }, personaBindings: { main: 'travel' } };
const deniedPrompt = messagesForRole(deniedRole, 'main')[0].content;
assert.ok(!deniedPrompt.includes('小旅') && !deniedPrompt.includes('private intro'), 'unauthorized roles must not receive Persona data');
assert.equal(state.personaAccessLogs.length, 2, 'denied roles must not create Persona read logs');
console.log('Persona checks passed: multiple profiles, per-session bindings, per-role consent, field filtering and access logs.');
