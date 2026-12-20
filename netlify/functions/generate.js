// Netlify Function: turns a topic into slide JSON using Google's Gemini API (free tier).
// Your key lives ONLY here, as the GEMINI_API_KEY environment variable in Netlify.
// Free-tier models, tried in order if one is busy (503) or unavailable.
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash']; // fastest first

function extractText(data) {
  if (typeof data.output_text === 'string') return data.output_text;
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const c = steps[i] && steps[i].content;
    if (Array.isArray(c)) {
      const t = c.map(p => (p && p.text) || '').join('');
      if (t) return t;
    }
  }
  return '';
}

const reply = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(obj)
});

const URL_ = 'https://generativelanguage.googleapis.com/v1beta/interactions';

function call(model, input) {
  return fetch(URL_, {
    method: 'POST',
    headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY || '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input, store: false })
  });
}

exports.handler = async (event) => {
  // Test mode: open /api/generate?test=1 in a browser to check the setup. Safe to remove later.
  if (event.httpMethod === 'GET' && event.queryStringParameters && event.queryStringParameters.test) {
    const out = { keySet: !!process.env.GEMINI_API_KEY, models: {} };
    await Promise.all(MODELS.map(async (m) => {
      try {
        const r = await call(m, 'Reply with the word OK');
        out.models[m] = r.status + (r.ok ? ' OK' : ' ' + (await r.text()).slice(0, 120));
      } catch (e) { out.models[m] = 'fetch error: ' + String((e && e.message) || e); }
    }));
    return reply(200, out);
  }
  if (event.httpMethod !== 'POST') return reply(405, { error: 'POST only' });
  let b = {};
  try { b = JSON.parse(event.body || '{}'); } catch (e) { return reply(400, { error: 'Bad request' }); }
  const topic = String(b.topic || '').trim().slice(0, 200);
  const notes = String(b.notes || '').trim().slice(0, 500);
  const who = b.who === 'Student' ? 'student' : 'teacher';
  const n = [4, 5, 6, 8, 10].includes(Number(b.n)) ? Number(b.n) : 5;
  if (!topic) return reply(400, { error: 'Topic required' });

  const prompt =
    `Draft a PowerPoint for a ${who}. Topic: ${topic}. Number of slides: exactly ${n} ` +
    `(slide 1 is a title slide whose single bullet is a subtitle). ` +
    (notes ? `Extra notes: ${notes}. ` : '') +
    `Keep it very short: max 3 bullets per slide, each under 8 words, no explanations. ` +
    `Reply with ONLY JSON, no other text: {"title": string, "slides": [{"title": string, "bullets": [string]}]}`;

  try {
    let r = null;
    for (const m of MODELS) {
      r = await call(m, prompt);
      if (r.ok) break;
      console.error('Gemini', m, r.status, (await r.text()).slice(0, 200));
      if (![429, 500, 503, 404].includes(r.status)) break; // try the next model only for busy/unavailable
    }
    if (r.status === 429) return reply(429, { error: 'Busy, try again soon' });
    if (!r.ok) return reply(502, { error: 'AI error' });
    const data = await r.json();
    const text = extractText(data).replace(/```json|```/g, '').trim();
    const a = text.indexOf('{'), z = text.lastIndexOf('}');
    if (a < 0 || z < a) return reply(502, { error: 'Bad AI reply' });
    return reply(200, JSON.parse(text.slice(a, z + 1)));
  } catch (e) {
    console.error('Function failed', e);
    return reply(500, { error: 'Failed' });
  }
};
