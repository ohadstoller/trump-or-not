/**
 * Generates parody tweets with xAI Grok (default) or OpenAI.
 * Both providers are called through the OpenAI SDK. Grok uses base URL
 * https://api.x.ai/v1 and the model id from the current xAI docs.
 */

import OpenAI from 'openai';
import { AIProviderConfig } from '../config/aiProvider';
import { logger } from '../utils/logger';

const SYSTEM_PROMPT = `You are Donald Trump writing tweets. Use his distinctive style:
- Confident and assertive tone
- Short, punchy sentences
- Occasional use of caps for EMPHASIS
- Strong opinions and reactions
- His characteristic phrases and speaking patterns
- Sometimes uses "!" for excitement
- Occasionally mentions "tremendous", "bigly", "fake news", etc.

Keep tweets under 280 characters. Make them sound authentically Trump - bold, opinionated, and engaging.`;

const MAX_TWEET_LENGTH = 280;
const MAX_RETRIES = 3;

export interface AIClientOptions {
  apiKey: string;
  baseURL?: string;
}

type Sleep = (ms: number) => Promise<void>;

const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createOpenAIClient(options: AIClientOptions): OpenAI {
  return new OpenAI({
    apiKey: options.apiKey,
    ...(options.baseURL ? { baseURL: options.baseURL } : {}),
  });
}

export class AIService {
  constructor(
    private readonly client: OpenAI,
    private readonly settings: Pick<AIProviderConfig, 'provider' | 'model'>,
    private readonly sleep: Sleep = defaultSleep,
  ) {}

  static fromProviderConfig(
    providerConfig: AIProviderConfig,
    options?: {
      client?: OpenAI;
      createClient?: (options: AIClientOptions) => OpenAI;
      sleep?: Sleep;
    },
  ): AIService {
    const client = options?.client
      ?? (options?.createClient ?? createOpenAIClient)({
        apiKey: providerConfig.apiKey,
        baseURL: providerConfig.baseURL,
      });

    return new AIService(
      client,
      { provider: providerConfig.provider, model: providerConfig.model },
      options?.sleep,
    );
  }

  /**
   * Generate a Trump-style tweet based on news headlines
   */
  async generateTweet(headlines: string): Promise<string> {
    const userPrompt = `Based on these current news headlines:

${headlines}

Write ONE tweet reacting to the most interesting or important story in Trump's voice. Make it engaging and authentic to his style.`;

    let attempts = 0;

    while (attempts < MAX_RETRIES) {
      attempts++;

      try {
        logger.info(`Generating tweet (attempt ${attempts}/${MAX_RETRIES})`, {
          provider: this.settings.provider,
          model: this.settings.model,
        });

        const response = await this.client.chat.completions.create({
          model: this.settings.model,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.85,
          max_tokens: 100,
          top_p: 0.95,
        });

        const tweet = response.choices[0]?.message?.content?.trim();

        if (!tweet) {
          throw new Error('Model returned an empty response');
        }

        const cleanedTweet = tweet.replace(/^["']|["']$/g, '');

        if (cleanedTweet.length > MAX_TWEET_LENGTH) {
          logger.warn(`Generated tweet too long (${cleanedTweet.length} chars), retrying...`);
          continue;
        }

        if (this.isTooGeneric(cleanedTweet)) {
          logger.warn('Generated tweet too generic, retrying...');
          continue;
        }

        logger.info('Successfully generated tweet', {
          provider: this.settings.provider,
          model: this.settings.model,
          length: cleanedTweet.length,
          preview: cleanedTweet.substring(0, 50) + '...',
        });

        return cleanedTweet;
      } catch (error) {
        logger.error(`Failed to generate tweet (attempt ${attempts})`, error);

        if (attempts >= MAX_RETRIES) {
          throw new Error('Failed to generate tweet after maximum retries');
        }

        await this.sleep(1000 * attempts);
      }
    }

    throw new Error('Failed to generate valid tweet');
  }

  /**
   * Extract key topics from a tweet for variety checking
   */
  async extractTopics(tweet: string): Promise<string[]> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.settings.model,
        messages: [
          {
            role: 'system',
            content: 'Extract 2-3 key topics or subjects from the tweet. Return only the topics as a comma-separated list.',
          },
          {
            role: 'user',
            content: `Tweet: "${tweet}"\n\nTopics:`,
          },
        ],
        temperature: 0.3,
        max_tokens: 50,
      });

      const topicsText = response.choices[0]?.message?.content?.trim() || '';
      const topics = topicsText
        .split(',')
        .map((topic) => topic.trim().toLowerCase())
        .filter((topic) => topic.length > 0);

      logger.info('Extracted topics', { topics });
      return topics;
    } catch (error) {
      logger.warn('Failed to extract topics, using empty list', error);
      return [];
    }
  }

  private isTooGeneric(tweet: string): boolean {
    const genericPhrases = [
      'i cannot',
      'i apologize',
      'as an ai',
      'i\'m sorry',
    ];

    const lowerTweet = tweet.toLowerCase();
    return genericPhrases.some((phrase) => lowerTweet.includes(phrase));
  }
}
