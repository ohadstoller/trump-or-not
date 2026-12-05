/**
 * Selects the model provider for tweet generation.
 *
 * Grok is the default. The model id matches the xAI docs quickstart and
 * chat completions guide (https://docs.x.ai): grok-4.7, via the
 * OpenAI-compatible base URL https://api.x.ai/v1.
 *
 * OpenAI is optional and used only when AI_PROVIDER=openai, or when
 * OPENAI_API_KEY is the only key configured (so existing setups keep working).
 */

export type AIProvider = 'grok' | 'openai';

/** Model id from the current xAI public docs. */
export const DEFAULT_GROK_MODEL = 'grok-4.7';

/** OpenAI-compatible Grok API. */
export const GROK_BASE_URL = 'https://api.x.ai/v1';

export const DEFAULT_OPENAI_MODEL = 'gpt-4-turbo-preview';

export interface AIProviderConfig {
  provider: AIProvider;
  model: string;
  apiKey: string;
  baseURL?: string;
}

export function resolveAIProvider(env: NodeJS.ProcessEnv): AIProviderConfig {
  const grokApiKey = env.XAI_API_KEY?.trim() || '';
  const openaiApiKey = env.OPENAI_API_KEY?.trim() || '';
  const explicit = env.AI_PROVIDER?.trim().toLowerCase() || '';

  if (explicit && explicit !== 'grok' && explicit !== 'openai') {
    throw new Error(`AI_PROVIDER must be "grok" or "openai" (received "${explicit}")`);
  }

  let provider: AIProvider;
  if (explicit === 'grok' || explicit === 'openai') {
    provider = explicit;
  } else if (grokApiKey) {
    provider = 'grok';
  } else if (openaiApiKey) {
    provider = 'openai';
  } else {
    provider = 'grok';
  }

  const model = env.AI_MODEL?.trim() || (provider === 'grok' ? DEFAULT_GROK_MODEL : DEFAULT_OPENAI_MODEL);

  return {
    provider,
    model,
    apiKey: provider === 'grok' ? grokApiKey : openaiApiKey,
    baseURL: provider === 'grok' ? GROK_BASE_URL : undefined,
  };
}
