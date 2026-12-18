import { callModelVault } from './api-vault.js';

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
    return { model: modelName, messages: normalized, max_tokens: maxTokens, temperature, stream: false };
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
