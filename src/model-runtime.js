import { callModelVault, openModelStream } from './api-vault.js';

function normalizeMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) throw new Error('至少需要一条对话消息。');
  return messages.map((message) => {
    const role = String(message?.role || '');
    if (!['system', 'user', 'assistant'].includes(role)) throw new Error('消息角色不受支持。');
    const content = typeof message.content === 'string' ? message.content : '';
    if (!content.trim()) throw new Error('当前基础版本只支持非空文本消息。');
    return { role, content };
  });
}

export function buildProviderRequest(provider, model, messages, options = {}) {
  const normalized = normalizeMessages(messages);
  const modelName = String(model || '').trim();
  if (!modelName || modelName.length > 200) throw new Error('请先选择有效模型。');
  const maxTokens = Math.max(1, Math.min(32768, Number(options.maxTokens) || 1024));
  const temperature = Math.max(0, Math.min(2, Number.isFinite(Number(options.temperature)) ? Number(options.temperature) : 0.7));

  if (provider === 'anthropic') {
    const system = normalized.filter(item => item.role === 'system').map(item => item.content).join('\n\n');
    return {
      model: modelName,
      max_tokens: maxTokens,
      temperature,
      ...(system ? { system } : {}),
      messages: normalized.filter(item => item.role !== 'system').map(item => ({ role: item.role, content: item.content }))
    };
  }
  if (provider === 'gemini') {
    const system = normalized.filter(item => item.role === 'system').map(item => item.content).join('\n\n');
    return {
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents: normalized.filter(item => item.role !== 'system').map(item => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.content }]
      })),
      generationConfig: { maxOutputTokens: maxTokens, temperature }
    };
  }
  if (['openai-compatible', 'custom-openai-compatible', 'openrouter'].includes(provider)) {
    return { model: modelName, messages: normalized, max_tokens: maxTokens, temperature, stream: !!options.stream };
  }
  throw new Error('暂不支持该模型服务商。');
}

function textFromParts(parts) {
  if (!Array.isArray(parts)) return '';
  return parts.map(part => typeof part === 'string' ? part : String(part?.text || '')).join('');
}

export function parseProviderResponse(provider, payload) {
  if (provider === 'anthropic') {
    const content = Array.isArray(payload?.content) ? payload.content : [];
    return {
      text: content.filter(item => item?.type === 'text').map(item => String(item.text || '')).join('\n'),
      usage: payload?.usage || null,
      model: payload?.model || null,
      stopReason: payload?.stop_reason || null
    };
  }
  if (provider === 'gemini') {
    const candidate = payload?.candidates?.[0];
    return {
      text: textFromParts(candidate?.content?.parts),
      usage: payload?.usageMetadata || null,
      model: null,
      stopReason: candidate?.finishReason || null
    };
  }
  const choice = payload?.choices?.[0];
  const content = choice?.message?.content;
  const text = typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map(part => String(part?.text || '')).join('')
      : '';
  return {
    text,
    usage: payload?.usage || null,
    model: payload?.model || null,
    stopReason: choice?.finish_reason || null
  };
}

export async function generateText({ provider, model, messages, maxTokens, temperature, signal }) {
  const body = buildProviderRequest(provider, model, messages, { maxTokens, temperature });
  const result = await callModelVault({
    action: 'proxy',
    profile_id: 'default',
    model,
    stream: false,
    body
  }, { signal });
  const parsed = parseProviderResponse(provider, result);
  if (!parsed.text) throw new Error('模型已返回响应，但没有找到可显示的文本内容。');
  return parsed;
}

export function extractStreamDelta(provider, payload) {
  if (provider === 'anthropic') {
    return {
      text: payload?.type === 'content_block_delta' && payload?.delta?.type === 'text_delta'
        ? String(payload.delta.text || '') : '',
      done: payload?.type === 'message_stop',
      usage: payload?.usage || null
    };
  }
  if (provider === 'gemini') {
    const candidate = payload?.candidates?.[0];
    return {
      text: textFromParts(candidate?.content?.parts),
      done: !!candidate?.finishReason,
      usage: payload?.usageMetadata || null
    };
  }
  const choice = payload?.choices?.[0];
  const delta = choice?.delta?.content;
  const text = typeof delta === 'string'
    ? delta
    : Array.isArray(delta)
      ? delta.map(part => String(part?.text || '')).join('')
      : '';
  return { text, done: choice?.finish_reason != null, usage: payload?.usage || null };
}

export function parseSseDataFrame(frame) {
  const data = String(frame || '').split(/\\r?\\n/)
    .filter(line => line.startsWith('data:'))
    .map(line => line.slice(5).replace(/^ /, ''))
    .join('\\n');
  if (!data || data === '[DONE]') return null;
  try { return JSON.parse(data); } catch { return null; }
}

export async function streamText({ provider, model, messages, maxTokens, temperature, signal, onChunk }) {
  const body = buildProviderRequest(provider, model, messages, { maxTokens, temperature, stream: true });
  if (provider === 'anthropic') body.stream = true;
  const stream = await openModelStream({ model, body, signal });
  if (!stream || typeof stream.getReader !== 'function') {
    throw new Error(stream?.detail || stream?.error || '无法建立模型流式连接。');
  }
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let usage = null;
  let stopReason = null;
  const consume = (frame) => {
    const payload = parseSseDataFrame(frame);
    if (!payload) return;
    const result = extractStreamDelta(provider, payload);
    if (result.text) {
      fullText += result.text;
      if (typeof onChunk === 'function') onChunk(result.text);
    }
    if (result.usage) usage = result.usage;
    if (result.done) stopReason = payload?.choices?.[0]?.finish_reason || payload?.stop_reason || payload?.candidates?.[0]?.finishReason || stopReason;
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() || '';
      frames.forEach(consume);
    }
    buffer += decoder.decode();
    if (buffer.trim()) consume(buffer);
  } finally {
    reader.releaseLock();
  }
  if (!fullText) throw new Error('模型流式响应结束，但没有收到文本内容。');
  return { text: fullText, usage, model, stopReason };
}
