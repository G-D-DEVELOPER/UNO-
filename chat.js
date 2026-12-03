// POST /api/chat — keeps the Anthropic key secret and saves the conversation to D1.
export async function onRequestPost({ request, env }) {
  if (!env.APP_TOKEN || request.headers.get('x-uno-token') !== env.APP_TOKEN)
    return new Response('unauthorized', { status: 401 });
  let body; try { body = await request.json(); } catch { return new Response('bad request', { status: 400 }); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-30) : [];
  if (!messages.length || messages[messages.length - 1].role !== 'user')
    return new Response('bad request', { status: 400 });
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 900, system: String(body.system || '').slice(0, 8000), messages })
  });
  if (!r.ok) return new Response('upstream error', { status: 502 });
  const d = await r.json();
  const text = d.content.filter(x => x.type === 'text').map(x => x.text).join('\n');
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO messages (role, content) VALUES (?, ?)').bind('user', String(messages[messages.length - 1].content)),
      env.DB.prepare('INSERT INTO messages (role, content) VALUES (?, ?)').bind('assistant', text)
    ]);
  } catch (_) {}
  return Response.json({ text });
}
