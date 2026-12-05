/**
 * Configuration management with environment variable validation
 */

import * as dotenv from 'dotenv';
import { AIProviderConfig, resolveAIProvider } from './aiProvider';
import { logger } from '../utils/logger';

// Load environment variables
dotenv.config();

export interface AppConfig {
  ai: AIProviderConfig;
  twitter: {
    apiKey: string;
    apiSecret: string;
    accessToken: string;
    accessSecret: string;
  };
  news: {
    apiKey: string | undefined;
  };
  app: {
    nodeEnv: string;
    timezone: string;
    dryRun: boolean;
  };
}

class ConfigManager {
  private config: AppConfig;

  constructor() {
    this.config = this.loadConfig();
    this.validateConfig();
  }

  private loadConfig(): AppConfig {
    return {
      ai: resolveAIProvider(process.env),
      twitter: {
        apiKey: process.env.TWITTER_API_KEY || '',
        apiSecret: process.env.TWITTER_API_SECRET || '',
        accessToken: process.env.TWITTER_ACCESS_TOKEN || '',
        accessSecret: process.env.TWITTER_ACCESS_SECRET || '',
      },
      news: {
        apiKey: process.env.NEWS_API_KEY,
      },
      app: {
        nodeEnv: process.env.NODE_ENV || 'development',
        timezone: process.env.TIMEZONE || 'America/New_York',
        dryRun: process.env.DRY_RUN === 'true',
      },
    };
  }

  private validateConfig(): void {
    const errors: string[] = [];

    if (!this.config.ai.apiKey) {
      const keyName = this.config.ai.provider === 'grok' ? 'XAI_API_KEY' : 'OPENAI_API_KEY';
      errors.push(`${keyName} is required for the ${this.config.ai.provider} provider`);
    }

    if (!this.config.twitter.apiKey) {
      errors.push('TWITTER_API_KEY is required');
    }
    if (!this.config.twitter.apiSecret) {
      errors.push('TWITTER_API_SECRET is required');
    }
    if (!this.config.twitter.accessToken) {
      errors.push('TWITTER_ACCESS_TOKEN is required');
    }
    if (!this.config.twitter.accessSecret) {
      errors.push('TWITTER_ACCESS_SECRET is required');
    }

    if (!this.config.news.apiKey) {
      logger.warn('NEWS_API_KEY not set, will use RSS feed instead');
    }

    if (errors.length > 0) {
      logger.error('Configuration validation failed', errors);
      throw new Error(`Missing required environment variables:\n${errors.join('\n')}`);
    }

    logger.info('Configuration loaded successfully', {
      nodeEnv: this.config.app.nodeEnv,
      dryRun: this.config.app.dryRun,
      aiProvider: this.config.ai.provider,
      aiModel: this.config.ai.model,
      hasNewsApiKey: !!this.config.news.apiKey,
    });
  }

  getConfig(): AppConfig {
    return this.config;
  }
}

// Export singleton instance
export const configManager = new ConfigManager();
export const config = configManager.getConfig();
