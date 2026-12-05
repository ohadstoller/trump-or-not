import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import OpenAI from 'openai';
import { AIProviderConfig } from '../src/config/aiProvider';
import { AIService } from '../src/services/aiService';

interface CapturedRequest {
  model: string;
  messages: Array<{ role: string; content: string }>;
}

function grokConfig(overrides: Partial<AIProviderConfig> = {}): AIProviderConfig {
  return {
    provider: 'grok',
    model: 'grok-4.7',
    apiKey: 'xai-test-key',
    baseURL: 'https://api.x.ai/v1',
    ...overrides,
  };
}

function mockClient(contents: Array<string | null>): { client: OpenAI; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;

  const client = {
    chat: {
      completions: {
        create: async (params: CapturedRequest) => {
          calls.push({ model: params.model, messages: params.messages });
          const content = contents[Math.min(index, contents.length - 1)];
          index += 1;
          return { choices: [{ message: { content } }] };
        },
      },
    },
  } as unknown as OpenAI;

  return { client, calls };
}

describe('AIService', () => {
  it('sends tweet generation to the configured Grok model without calling the network', async () => {
    const { client, calls } = mockClient(['"Tremendous economy. The best numbers!"']);
    const service = new AIService(client, { provider: 'grok', model: 'grok-4.7' }, async () => {});

    const tweet = await service.generateTweet('Markets hit a record high');

    assert.equal(tweet, 'Tremendous economy. The best numbers!');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].model, 'grok-4.7');
    assert.equal(calls[0].messages[0].role, 'system');
    assert.match(calls[0].messages[1].content, /Markets hit a record high/);
  });

  it('points the Grok client at the xAI base URL', async () => {
    const seen: Array<{ apiKey: string; baseURL?: string }> = [];
    const { client } = mockClient(['Big news today!']);

    const service = AIService.fromProviderConfig(grokConfig(), {
      createClient: (options) => {
        seen.push(options);
        return client;
      },
    });

    const tweet = await service.generateTweet('A headline');

    assert.deepEqual(seen, [{ apiKey: 'xai-test-key', baseURL: 'https://api.x.ai/v1' }]);
    assert.equal(tweet, 'Big news today!');
  });

  it('omits a custom base URL for the optional OpenAI provider', () => {
    const seen: Array<{ apiKey: string; baseURL?: string }> = [];
    const { client } = mockClient(['A tweet']);

    AIService.fromProviderConfig(
      {
        provider: 'openai',
        model: 'gpt-4-turbo-preview',
        apiKey: 'openai-test-key',
      },
      {
        createClient: (options) => {
          seen.push(options);
          return client;
        },
      },
    );

    assert.deepEqual(seen, [{ apiKey: 'openai-test-key', baseURL: undefined }]);
  });

  it('retries when the model returns a tweet that is too long, then accepts the next one', async () => {
    const { client, calls } = mockClient(['x'.repeat(281), 'Short and tremendous.']);
    const service = new AIService(client, { provider: 'grok', model: 'grok-4.7' }, async () => {});

    const tweet = await service.generateTweet('Headline');

    assert.equal(tweet, 'Short and tremendous.');
    assert.equal(calls.length, 2);
    assert.equal(calls[1].model, 'grok-4.7');
  });

  it('retries empty responses and fails without sleeping on a real timer', async () => {
    const { client } = mockClient([null, null, null]);
    let sleeps = 0;
    const service = new AIService(client, { provider: 'grok', model: 'grok-4.7' }, async () => {
      sleeps += 1;
    });

    await assert.rejects(
      () => service.generateTweet('Headline'),
      /Failed to generate tweet after maximum retries/,
    );
    assert.equal(sleeps, 2);
  });

  it('extracts topics with the same configured model', async () => {
    const { client, calls } = mockClient(['Economy, Jobs, Markets']);
    const service = new AIService(client, { provider: 'grok', model: 'grok-4.7' }, async () => {});

    const topics = await service.extractTopics('Jobs are tremendous.');

    assert.deepEqual(topics, ['economy', 'jobs', 'markets']);
    assert.equal(calls[0].model, 'grok-4.7');
    assert.match(calls[0].messages[1].content, /Jobs are tremendous/);
  });

  it('returns no topics when the mocked model call fails', async () => {
    const client = {
      chat: {
        completions: {
          create: async () => {
            throw new Error('simulated provider failure');
          },
        },
      },
    } as unknown as OpenAI;
    const service = new AIService(client, { provider: 'grok', model: 'grok-4.7' }, async () => {});

    const topics = await service.extractTopics('Anything');

    assert.deepEqual(topics, []);
  });
});
