/**
 * Live check of the configured model provider.
 * Run with: npm run test:ai
 * This calls the real API. Unit tests in tests/ mock the network instead.
 */

import { logger } from './utils/logger';
import { config } from './config';
import { AIService } from './services/aiService';

const SAMPLE_HEADLINES = `1. Biden announces new climate initiative worth $50 billion
2. Stock market reaches record high as tech stocks surge
3. Supreme Court to hear major case on social media regulation
4. Unemployment rate drops to lowest level in 50 years
5. NASA announces plans for Mars mission in 2026`;

async function testAIService(): Promise<void> {
  const aiService = AIService.fromProviderConfig(config.ai);
  logger.info('=== Testing AI Service ===', {
    provider: config.ai.provider,
    model: config.ai.model,
  });

  try {
    logger.info('Generating Trump-style tweet from sample headlines...');
    const tweet = await aiService.generateTweet(SAMPLE_HEADLINES);

    logger.info('Successfully generated tweet:', {
      length: tweet.length,
      content: tweet,
    });

    console.log('\n--- Generated Tweet ---');
    console.log(tweet);
    console.log(`--- Length: ${tweet.length}/280 ---\n`);

    logger.info('Extracting topics from tweet...');
    const topics = await aiService.extractTopics(tweet);

    logger.info('Successfully extracted topics:', { topics });
    console.log('\n--- Extracted Topics ---');
    topics.forEach((topic, index) => {
      console.log(`  ${index + 1}. ${topic}`);
    });

    logger.info('\n=== AI Service Test Passed ===');
    process.exit(0);
  } catch (error) {
    logger.error('=== AI Service Test Failed ===', error);
    process.exit(1);
  }
}

testAIService();
