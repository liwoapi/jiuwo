const PROVIDER_DEFAULTS = {
  'openai-compatible': 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  custom: ''
};

export function normalizeApiEndpoint(input) {
  let url;
  try { url = new URL(String(input || '').trim()); } catch {
    throw new Error('API 地址格式不正确。');
  }
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('仅支持 HTTP 或 HTTPS 地址。');
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('非本机地址必须使用 HTTPS。');
  }
  return url.toString().replace(new RegExp('/+}

export function buildModelsUrl(endpoint) {
  const base = normalizeApiEndpoint(endpoint);
  return base.toLowerCase().endsWith('/v1') ? base + '/models' : base + '/v1/models';
}

export function sanitizeApiConfig(config = {}) {
  return {
    provider: Object.hasOwn(PROVIDER_DEFAULTS, config.provider) ? config.provider : 'custom',
    endpoint: String(config.endpoint || ''),
    model: String(config.model || '')
  };
}

export function getProviderDefaults() {
  return { ...PROVIDER_DEFAULTS };
}
), '');
}

export function buildModelsUrl(endpoint) {
  const base = normalizeApiEndpoint(endpoint);
  return /\\/v1$/i.test(base) ? `${base}/models` : `${base}/v1/models`;
}

export function sanitizeApiConfig(config = {}) {
  return {
    provider: Object.hasOwn(PROVIDER_DEFAULTS, config.provider) ? config.provider : 'custom',
    endpoint: String(config.endpoint || ''),
    model: String(config.model || '')
  };
}

export function getProviderDefaults() {
  return { ...PROVIDER_DEFAULTS };
}
