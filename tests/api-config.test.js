import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiEndpoint, buildModelsUrl, sanitizeApiConfig, getProviderDefaults } from '../src/api-config.js';

test('normalizes trailing slashes and builds models URL for v1 endpoints', () => {
  assert.equal(buildModelsUrl('https://relay.example/v1/'), 'https://relay.example/v1/models');
});

test('adds v1 when endpoint does not include it', () => {
  assert.equal(buildModelsUrl('https://relay.example'), 'https://relay.example/v1/models');
});

test('rejects insecure non-local HTTP endpoints', () => {
  assert.throws(() => normalizeApiEndpoint('http://relay.example/v1'), /HTTPS/);
  assert.equal(normalizeApiEndpoint('http://localhost:3000/v1'), 'http://localhost:3000/v1');
});

test('sanitizes persisted configuration without accepting a secret field', () => {
  const result = sanitizeApiConfig({ provider: 'openrouter', endpoint: 'https://openrouter.ai/api/v1', model: 'x', apiKey: 'secret' });
  assert.deepEqual(result, { provider: 'openrouter', endpoint: 'https://openrouter.ai/api/v1', model: 'x' });
  assert.deepEqual(getProviderDefaults(), {
    'openai-compatible': 'https://api.openai.com/v1',
    openrouter: 'https://openrouter.ai/api/v1',
    custom: ''
  });
});
