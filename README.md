# Signal — Decision Agent

Tell it what you're deciding. It searches the web for real options, compares only the
factors that actually matter, picks one clear winner, and flags anything it's genuinely
unsure about instead of guessing.

- `index.html` — the frontend (static, no build step)
- `api/decide.js` — a Vercel serverless function that calls the Anthropic API server-side,
  so your API key is never exposed to the browser

## 1. Get an OpenRouter API key

Create one at [openrouter.ai/keys](https://openrouter.ai/keys) if you don't have one, and add
some credit. This app calls Claude Sonnet 5 (`anthropic/claude-sonnet-5`) through OpenRouter's
OpenAI-compatible endpoint, with OpenRouter's built-in `web` plugin for live search grounding.
OpenRouter adds a small margin on top of the underlying model's price — you're billed by
OpenRouter, not Anthropic directly.

## 2. Run it locally

```bash
cp .env.example .env      # then paste in your real key
npm run dev
```

Open **http://localhost:3000** and try a decision.

This uses a small built-in Node server (`server.js`) — no Vercel CLI, no build step. It
runs the exact same `api/decide.js` handler that Vercel runs in production, so nothing
behaves differently between local dev and the deployed site.

## 3. Push to GitHub

```bash
cd signal-app
git init
git add .
git commit -m "Initial commit: Signal decision agent"
gh repo create signal --public --source=. --push
```

(No `gh` CLI? Create an empty repo on github.com, then:
`git remote add origin https://github.com/<you>/signal.git && git push -u origin main`)

## 4. Deploy to Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import the GitHub repo you just pushed.
2. Framework preset: **Other** (no build step needed — Vercel will serve `index.html` as a
   static file and auto-detect `api/decide.js` as a serverless function).
3. Before deploying, add an environment variable:
   - **Name:** `OPENROUTER_API_KEY`
   - **Value:** your key from openrouter.ai/keys
   - Apply it to Production, Preview, and Development.
4. Click **Deploy**. Vercel gives you a live URL (`your-project.vercel.app`) in about a minute.

## Notes

- **History** is stored in each visitor's browser (`localStorage`), not shared across
  devices or users.
- **Cost**: every decision makes one OpenRouter call with web search enabled, billed to
  your OpenRouter account. Check [openrouter.ai/anthropic/claude-sonnet-5](https://openrouter.ai/anthropic/claude-sonnet-5)
  for current pricing. An open `/api/decide` endpoint can be called by anyone with the
  URL — fine for personal use; for a public link, add rate limiting or auth in
  `api/decide.js` so a stranger can't run up your bill.
- The model slug used is `anthropic/claude-sonnet-5`. To try a different model (e.g. a
  cheaper or faster one), browse [openrouter.ai/models](https://openrouter.ai/models) and
  set the `OPENROUTER_MODEL` environment variable to its slug — no code change needed.
- OpenRouter's `web` plugin (not Anthropic's native search tool) powers the research step
  here — see [openrouter.ai/docs](https://openrouter.ai/docs) for how it selects sources.
