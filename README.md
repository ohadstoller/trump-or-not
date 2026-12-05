# Trump or Not

A scheduled bot that reads the news and posts a short parody tweet. **Grok writes the tweet.** The app calls the xAI API (`https://api.x.ai/v1`, model `grok-4.7`) through the OpenAI-compatible Chat Completions endpoint. OpenAI still works if you opt in.

## How Grok is used

1. `src/config/aiProvider.ts` picks the provider. **Grok is the default** whenever `XAI_API_KEY` is set, when both keys are set, and when nothing is configured yet.
2. `src/services/aiService.ts` sends the headlines plus a style prompt to `chat.completions` using model `grok-4.7` (the id in the current [xAI docs](https://docs.x.ai)).
3. The same call shape targets OpenAI only when you set `AI_PROVIDER=openai`, or when `OPENAI_API_KEY` is the only key present so an existing setup keeps running.

No API call is made until the bot actually drafts a tweet. `npm test` covers provider selection with a mocked client.

## Run

Node.js 20+.

```bash
npm install
cp .env.example .env
npm run dry-run
```

`dry-run` fetches headlines and asks Grok for a tweet, then skips posting. `npm start` posts for real after `npm run build`.

### Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `XAI_API_KEY` | Yes, for the default provider | xAI key from [console.x.ai](https://console.x.ai). Sent as `Authorization: Bearer` to `https://api.x.ai/v1`. |
| `AI_PROVIDER` | No | `grok` (default) or `openai`. |
| `AI_MODEL` | No | Overrides the model. Defaults: `grok-4.7`, or `gpt-4-turbo-preview` when the provider is OpenAI. |
| `OPENAI_API_KEY` | Only if `AI_PROVIDER=openai` | Optional OpenAI provider. |
| `TWITTER_API_KEY`, `TWITTER_API_SECRET`, `TWITTER_ACCESS_TOKEN`, `TWITTER_ACCESS_SECRET` | Yes, to post | X API v2 user credentials. |
| `NEWS_API_KEY` | No | NewsAPI headlines. Without it, the bot uses the Google News RSS feed. |
| `DRY_RUN` | No | `true` generates a tweet and does not post it. |
| `TIMEZONE` | No | Defaults to `America/New_York`. |

Copy `.env.example` and replace the placeholders. Do not commit real keys. In GitHub Actions, set the same names as repository secrets (`XAI_API_KEY`, and `OPENAI_API_KEY` only if you want the optional provider). `AI_PROVIDER` and `AI_MODEL` are repository variables when you want to override the defaults.

## Checks

```bash
npm run lint
npm test
npm run build
```

`npm test` does not call xAI or OpenAI. `npm run test:ai` does, and needs a real key.

## Layout

```
src/config/aiProvider.ts    provider and model selection
src/services/aiService.ts   Grok / OpenAI chat call
src/services/newsService.ts headlines
src/services/twitterService.ts posting
src/index.ts                one run: news → Grok → post
tests/                      mocked provider tests
.github/workflows/post-tweet.yml
```

GitHub Actions runs the bot several times a day (`post-tweet.yml`). The phase notes in `docs/` describe the original build; this README is the current source of truth for the model provider.

## License

MIT. Copyright Ohad Stoller. See [LICENSE](LICENSE).

This is a parody. Generated posts are fictional.
