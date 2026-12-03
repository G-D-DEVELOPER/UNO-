// GET /api/history — last 80 messages, so every device sees the same conversation.
export async function onRequestGet({ request, env }) {
  if (!env.APP_TOKEN || request.headers.get('x-uno-token') !== env.APP_TOKEN)
    return new Response('unauthorized', { status: 401 });
  const { results } = await env.DB.prepare(
    'SELECT role, content FROM (SELECT id, role, content FROM messages ORDER BY id DESC LIMIT 80) ORDER BY id ASC'
  ).all();
  return Response.json({ messages: results });
}
