# UNO 1️⃣ — Inshuti yawe y'Ikinyarwanda

Ibirimo: app (public/), Worker (src/worker.js), wrangler.toml.
Ubwenge: Cloudflare Workers AI (ubuntu). Ububiko: D1 `uno-memory`.

## Gushyira kuri Cloudflare (Workers)
1. Shyira dosiye zose kuri GitHub (repo yawe), ziri mu ntangiriro (root).
2. Cloudflare → Workers & Pages → Create → Import a repository.
   - Build command: (ubusa)
   - Deploy command: npx wrangler deploy
3. Muri wrangler.toml, `name` igomba guhwana n'izina rya Worker yawe.
4. Worker → Settings → Variables and Secrets → Add → type **Secret**:
   - `APP_TOKEN` = passcode wihimbiye (interuro ndende)
   (Ntukeneye ANTHROPIC_API_KEY.)
5. Fungura aderesi ya Worker (….workers.dev) kuri telefone:
   - iPhone: Safari → Share → Add to Home Screen
   - Android: Chrome → ⋮ → Install app
6. Muri UNO: ⚙️ → shyiramo izina na passcode.
