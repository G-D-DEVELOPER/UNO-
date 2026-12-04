// UNO — Cloudflare Worker: serves the app (public/) and the /api routes.
// Free brain: Workers AI. Memory: D1. Protected by the APP_TOKEN secret.
const MODEL = '@cf/google/gemma-4-26b-a4b-it';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/chat' && request.method === 'POST') return chat(request, env);
    if (pathname === '/api/history' && request.method === 'GET') return history(request, env);
    return env.ASSETS.fetch(request);
  }
};

const authorized = (request, env) => !!env.APP_TOKEN && request.headers.get('x-uno-token') === env.APP_TOKEN;

async function chat(request, env) {
  if (!authorized(request, env)) return new Response('unauthorized', { status: 401 });
  let body; try { body = await request.json(); } catch { return new Response('bad request', { status: 400 }); }
  const msgs = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return new Response('bad request', { status: 400 });

  let out;
  try {
    out = await env.AI.run(MODEL, {
      messages: [{ role: 'system', content: String(body.system || '').slice(0, 8000) }, ...msgs],
      max_tokens: 600,
      chat_template_kwargs: { enable_thinking: false }
    });
  } catch (e) {
    const m = String((e && e.message) || e);
    return new Response('ai unavailable', { status: /limit|quota|neuron|capacity|429|3040/i.test(m) ? 429 : 502 });
  }
  const text = String(out.response ?? out.choices?.[0]?.message?.content ?? out.result?.response ?? '').trim();
  if (!text) return new Response('empty', { status: 502 });

  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO messages (role, content) VALUES (?, ?)').bind('user', String(msgs[msgs.length - 1].content)),
      env.DB.prepare('INSERT INTO messages (role, content) VALUES (?, ?)').bind('assistant', text)
    ]);
  } catch (_) {}
  return Response.json({ text });
}

async function history(request, env) {
  if (!authorized(request, env)) return new Response('unauthorized', { status: 401 });
  const { results } = await env.DB.prepare(
    'SELECT role, content FROM (SELECT id, role, content FROM messages ORDER BY id DESC LIMIT 80) ORDER BY id ASC'
  ).all();
  return Response.json({ messages: results });
}
