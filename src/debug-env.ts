/**
 * Debug script to check environment variables (without exposing secrets)
 * Run with: npm run debug:env
 */

import * as dotenv from 'dotenv';
import { resolveAIProvider } from './config/aiProvider';
import { logger } from './utils/logger';

// Load .env file if in development
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

function maskSecret(value: string | undefined): string {
  if (!value) return '❌ NOT SET';
  if (value.length < 10) return '❌ TOO SHORT (invalid)';
  return `✅ SET (${value.length} chars, starts with: ${value.substring(0, 8)}...)`;
}

function checkEnv(): void {
  logger.info('=== Environment Variables Check ===\n');

  let provider: ReturnType<typeof resolveAIProvider>;
  try {
    provider = resolveAIProvider(process.env);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid AI provider configuration';
    logger.error(message);
    process.exit(1);
  }

  const checks: Array<{ name: string; value: string | undefined; secret: boolean; required: boolean }> = [
    { name: 'NODE_ENV', value: process.env.NODE_ENV || 'development', secret: false, required: false },
    { name: 'DRY_RUN', value: process.env.DRY_RUN || 'not set', secret: false, required: false },
    { name: 'AI_PROVIDER', value: `${process.env.AI_PROVIDER || '(unset)'} → ${provider.provider}`, secret: false, required: false },
    { name: 'AI_MODEL', value: provider.model, secret: false, required: false },
    { name: 'XAI_API_KEY', value: process.env.XAI_API_KEY, secret: true, required: provider.provider === 'grok' },
    { name: 'OPENAI_API_KEY', value: process.env.OPENAI_API_KEY, secret: true, required: provider.provider === 'openai' },
    { name: 'TWITTER_API_KEY', value: process.env.TWITTER_API_KEY, secret: true, required: true },
    { name: 'TWITTER_API_SECRET', value: process.env.TWITTER_API_SECRET, secret: true, required: true },
    { name: 'TWITTER_ACCESS_TOKEN', value: process.env.TWITTER_ACCESS_TOKEN, secret: true, required: true },
    { name: 'TWITTER_ACCESS_SECRET', value: process.env.TWITTER_ACCESS_SECRET, secret: true, required: true },
    { name: 'NEWS_API_KEY', value: process.env.NEWS_API_KEY, secret: true, required: false },
  ];

  let hasErrors = false;

  checks.forEach(check => {
    const displayValue = check.secret ? maskSecret(check.value) : check.value;
    const missing = !check.value || (check.secret && check.value.length < 10);
    const status = missing ? '❌' : '✅';

    console.log(`${status} ${check.name}: ${displayValue}`);

    if (missing && check.required) {
      hasErrors = true;
    }
  });

  logger.info('\n=== Summary ===');
  if (hasErrors) {
    logger.error('❌ Some required environment variables are missing or invalid!');
    logger.error(`Active provider is ${provider.provider} (${provider.model}).`);
    process.exit(1);
  } else {
    logger.info(`✅ Required environment variables are set for ${provider.provider} (${provider.model}).`);
    process.exit(0);
  }
}

checkEnv();
