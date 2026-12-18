import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProviderRequest, parseProviderResponse, extractStreamDelta, parseSseDataFrame } from '../src/model-runtime.js';

test('builds OpenAI-compatible chat request', () => {
  const body = buildProviderRequest('openai-compatible', 'gpt-test', [
    { role: 'system', content: 'Be concise.' },
    { role: 'user', content: 'Hello' }
  ]);
  assert.equal(body.model, 'gpt-test');
  assert.equal(body.messages.length, 2);
  assert.equal(body.max_tokens, 1024);
  assert.equal(body.stream, false);
});

test('maps system and assistant roles for Anthropic', () => {
  const body = buildProviderRequest('anthropic', 'claude-test', [
    { role: 'system', content: 'System rule' },
    { role: 'user', content: 'Hi' },
    { role: 'assistant', content: 'Hello' }
  ]);
  assert.equal(body.system, 'System rule');
  assert.deepEqual(body.messages.map(item => item.role), ['user', 'assistant']);
  assert.equal(body.max_tokens, 1024);
});

test('maps assistant role to model for Gemini', () => {
  const body = buildProviderRequest('gemini', 'gemini-test', [
    { role: 'system', content: 'System rule' },
    { role: 'user', content: 'Hi' },
    { role: 'assistant', content: 'Hello' }
  ]);
  assert.equal(body.systemInstruction.parts[0].text, 'System rule');
  assert.deepEqual(body.contents.map(item => item.role), ['user', 'model']);
});

test('parses OpenAI, Anthropic and Gemini text responses', () => {
  assert.equal(parseProviderResponse('openai-compatible', {
    choices: [{ message: { content: 'OpenAI answer' } }]
  }).text, 'OpenAI answer');
  assert.equal(parseProviderResponse('anthropic', {
    content: [{ type: 'text', text: 'Claude answer' }]
  }).text, 'Claude answer');
  assert.equal(parseProviderResponse('gemini', {
    candidates: [{ content: { parts: [{ text: 'Gemini answer' }] } }]
  }).text, 'Gemini answer');
});

test('rejects empty or unsupported model requests', () => {
  assert.throws(() => buildProviderRequest('openai-compatible', '', [{ role: 'user', content: 'Hi' }]), /模型/);
  assert.throws(() => buildProviderRequest('unsupported', 'model', [{ role: 'user', content: 'Hi' }]), /支持/);
});

test('extracts streaming deltas for OpenAI-compatible, Anthropic and Gemini', () => {
  assert.equal(extractStreamDelta('openai-compatible', {
    choices: [{ delta: { content: 'A' }, finish_reason: null }]
  }).text, 'A');
  assert.equal(extractStreamDelta('anthropic', {
    type: 'content_block_delta', delta: { type: 'text_delta', text: 'B' }
  }).text, 'B');
  assert.equal(extractStreamDelta('gemini', {
    candidates: [{ content: { parts: [{ text: 'C' }] } }]
  }).text, 'C');
});


test('parses SSE data frames with CRLF, multiline data and terminal markers', () => {
    assert.deepEqual(parseSseDataFrame(['event: message', 'data: {"type":"delta",', 'data: "text":"hello"}'].join(String.fromCharCode(13, 10))), { type: 'delta', text: 'hello' });
  assert.equal(parseSseDataFrame('data: [DONE]'), null);
  assert.equal(parseSseDataFrame('data: not-json'), null);
});
