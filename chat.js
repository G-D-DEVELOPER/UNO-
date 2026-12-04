// POST /api/chat — free brain via Cloudflare Workers AI (free daily allowance), saves chat to D1.
const MODEL = '@cf/google/gemma-4-26b-a4b-it';

export async function onRequestPost({ request, env }) {
  if (!env.APP_TOKEN || request.headers.get('x-uno-token') !== env.APP_TOKEN)
    return new Response('unauthorized', { status: 401 });
  let body; try { body = await request.json(); } catch { return new Response('bad request', { status: 400 }); }
  const history = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  if (!history.length || history[history.length - 1].role !== 'user')
    return new Response('bad request', { status: 400 });

  let out;
  try {
    out = await env.AI.run(MODEL, {
      messages: [{ role: 'system', content: String(body.system || '').slice(0, 8000) }, ...history],
      max_tokens: 600,
      chat_template_kwargs: { enable_thinking: false }
    });
  } catch (e) {
    const m = String(e && e.message || e);
    // daily free allowance used up or capacity problem
    return new Response('ai unavailable', { status: /limit|quota|neuron|capacity|429|3040/i.test(m) ? 429 : 502 });
  }
  const text = (out.response ?? out.choices?.[0]?.message?.content ?? out.result?.response ?? '').toString().trim();
  if (!text) return new Response('empty', { status: 502 });

  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO messages (role, content) VALUES (?, ?)').bind('user', String(history[history.length - 1].content)),
      env.DB.prepare('INSERT INTO messages (role, content) VALUES (?, ?)').bind('assistant', text)
    ]);
  } catch (_) {}
  return Response.json({ text });
}
