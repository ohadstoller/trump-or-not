import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_GROK_MODEL,
  DEFAULT_OPENAI_MODEL,
  GROK_BASE_URL,
  resolveAIProvider,
} from '../src/config/aiProvider';

describe('resolveAIProvider', () => {
  it('defaults to Grok when XAI_API_KEY is set, even if an OpenAI key is also present', () => {
    const resolved = resolveAIProvider({
      XAI_API_KEY: 'xai-test-key',
      OPENAI_API_KEY: 'openai-test-key',
    });

    assert.equal(resolved.provider, 'grok');
    assert.equal(resolved.model, DEFAULT_GROK_MODEL);
    assert.equal(resolved.model, 'grok-4.7');
    assert.equal(resolved.apiKey, 'xai-test-key');
    assert.equal(resolved.baseURL, GROK_BASE_URL);
  });

  it('defaults to Grok when no provider or keys are configured', () => {
    const resolved = resolveAIProvider({});

    assert.equal(resolved.provider, 'grok');
    assert.equal(resolved.model, 'grok-4.7');
    assert.equal(resolved.apiKey, '');
    assert.equal(resolved.baseURL, 'https://api.x.ai/v1');
  });

  it('uses OpenAI only when that is the only configured key', () => {
    const resolved = resolveAIProvider({
      OPENAI_API_KEY: ' openai-test-key ',
    });

    assert.equal(resolved.provider, 'openai');
    assert.equal(resolved.model, DEFAULT_OPENAI_MODEL);
    assert.equal(resolved.apiKey, 'openai-test-key');
    assert.equal(resolved.baseURL, undefined);
  });

  it('lets AI_PROVIDER select OpenAI while a Grok key is present', () => {
    const resolved = resolveAIProvider({
      AI_PROVIDER: 'OpenAI',
      XAI_API_KEY: 'xai-test-key',
      OPENAI_API_KEY: 'openai-test-key',
    });

    assert.equal(resolved.provider, 'openai');
    assert.equal(resolved.apiKey, 'openai-test-key');
    assert.equal(resolved.baseURL, undefined);
  });

  it('lets AI_PROVIDER force Grok when only an OpenAI key is present', () => {
    const resolved = resolveAIProvider({
      AI_PROVIDER: 'grok',
      OPENAI_API_KEY: 'openai-test-key',
    });

    assert.equal(resolved.provider, 'grok');
    assert.equal(resolved.apiKey, '');
    assert.equal(resolved.baseURL, GROK_BASE_URL);
  });

  it('honors an explicit model override', () => {
    const resolved = resolveAIProvider({
      XAI_API_KEY: 'xai-test-key',
      AI_MODEL: ' grok-4.7 ',
    });

    assert.equal(resolved.model, 'grok-4.7');
  });

  it('rejects an unknown AI_PROVIDER value', () => {
    assert.throws(
      () => resolveAIProvider({ AI_PROVIDER: 'claude' }),
      /AI_PROVIDER must be "grok" or "openai"/,
    );
  });
});
