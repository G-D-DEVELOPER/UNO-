
// POST /api/chat — UNO uses Cloudflare Workers AI and saves conversations to D1.
export async function onRequestPost({ request, env }) {
  if (!env.APP_TOKEN || request.headers.get("x-uno-token") !== env.APP_TOKEN) {
    return new Response("unauthorized", { status: 401 });
  }

  if (!env.AI) {
    return new Response("Workers AI binding AI is missing", { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }

  const messages = Array.isArray(body.messages)
    ? body.messages.slice(-30)
    : [];

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return new Response("bad request", { status: 400 });
  }

  const conversation = messages
    .filter(m => ["user", "assistant"].includes(m.role))
    .map(m => ({
      role: m.role,
      content: String(m.content || "").slice(0, 6000)
    }));

  try {
    const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        {
          role: "system",
          content: String(body.system || "").slice(0, 8000)
        },
        ...conversation
      ],
      max_tokens: 900
    });

    const answer = result.response || "Mbabarira, sinabashije gusubiza. Ongera ugerageze.";

    try {
      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO messages (role, content) VALUES (?, ?)"
        ).bind("user", String(messages[messages.length - 1].content)),
        env.DB.prepare(
          "INSERT INTO messages (role, content) VALUES (?, ?)"
        ).bind("assistant", answer)
      ]);
    } catch (dbError) {
      // The AI reply can still be returned if saving history fails.
    }

    return Response.json({ text: answer });
  } catch (error) {
    return new Response("AI service error", { status: 502 });
  }
}
