// Vercel serverless function.
// Keeps the Anthropic API key on the server — never exposed to the browser.

const SYSTEM_PROMPT = `You are a decision-research agent. The user wastes time comparing options and wants ONE clear, well-justified recommendation instead of raw research.

Rules:
- Use web search to find current, real options and real facts. Do not invent products, prices, specs, or reviews.
- Identify only the 2-5 factors that actually drive this decision for this user — ignore marketing fluff, vague superlatives, and irrelevant specs.
- Compare 3-5 realistic leading options against those factors.
- Pick ONE clear winner. Do not hedge with "it depends" — make the call, then explain the trade-off honestly.
- If something important is genuinely uncertain, unverifiable, contradicted across sources, or likely to change (price, stock, a claim only one source makes), you MUST say so explicitly rather than guessing or smoothing it over. Do not fabricate certainty.
- Be concise. No filler sentences, no generic praise, no "in conclusion."

Respond with ONLY a raw JSON object (no markdown fences, no preamble, no commentary) matching exactly this shape:
{
  "verdict_title": "string - the one clear recommendation, specific (e.g. 'Sony WH-1000XM5')",
  "confidence": "high | medium | low",
  "why": ["string reason 1", "string reason 2", "string reason 3"],
  "sources_scanned": number (realistic estimate of distinct sources/pages you drew on),
  "options_considered": number (how many real options you compared),
  "comparison": {
    "factors": ["factor 1", "factor 2", "factor 3"],
    "rows": [
      {"option": "string", "values": ["value for factor1", "value for factor2", "value for factor3"], "winner": true/false}
    ]
  },
  "uncertainties": ["string - a specific thing that is genuinely unclear, unverifiable, or could change, or empty array if truly none"],
  "sources": [{"title": "string", "url": "string", "domain": "string"}]
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const { question, criteria, constraints } = req.body || {};

  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: 'A decision question is required.' });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'Server is missing OPENROUTER_API_KEY. Add it in your Vercel project settings under Environment Variables.'
    });
  }

  let userPrompt = `Decision: ${question.trim()}`;
  if (criteria && criteria.trim()) userPrompt += `\nWhat matters to me: ${criteria.trim()}`;
  if (constraints && constraints.trim()) userPrompt += `\nConstraints: ${constraints.trim()}`;

  try {
    const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        // Optional but recommended by OpenRouter for analytics/rankings — safe to leave as-is or edit.
        'HTTP-Referer': process.env.SITE_URL || 'https://signal.vercel.app',
        'X-Title': 'Signal - Decision Agent'
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || 'anthropic/claude-sonnet-5',
        max_tokens: 4000,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        // OpenRouter's built-in web search grounding (uses Exa under the hood).
        plugins: [{ id: 'web' }]
      })
    });

    if (!orRes.ok) {
      const errText = await orRes.text();
      return res.status(orRes.status).json({ error: `OpenRouter API error: ${errText}` });
    }

    const data = await orRes.json();
    let raw = (data.choices?.[0]?.message?.content || '').trim();
    raw = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

    const firstBrace = raw.indexOf('{');
    const lastBrace = raw.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1) {
      return res.status(502).json({ error: 'Could not parse a result from the model response.' });
    }

    const parsed = JSON.parse(raw.slice(firstBrace, lastBrace + 1));
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Unexpected server error.' });
  }
}
