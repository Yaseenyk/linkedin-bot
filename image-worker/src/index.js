/**
 * POST /  { "prompt": "...", "steps": 4 }   with   Authorization: Bearer <IMAGE_KEY>
 * Answers with a 1024x1024 JPEG made by FLUX.1 schnell. Anything else gets 401/404. The key keeps strangers from using up the free daily allowance.
 */
const MODEL = "@cf/black-forest-labs/flux-1-schnell";

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health") return new Response("ok");
    if (req.method !== "POST" || url.pathname !== "/") return new Response("not found", { status: 404 });
    const got = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    if (!env.IMAGE_KEY || !same(got, env.IMAGE_KEY)) return new Response("unauthorised", { status: 401 });
    let body;
    try { body = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
    const prompt = String(body.prompt || "").slice(0, 2000);
    if (prompt.length < 3) return new Response("prompt needed", { status: 400 });
    const steps = Math.min(8, Math.max(1, Number(body.steps) || 4));
    try {
      const out = await env.AI.run(MODEL, { prompt, steps });
      if (!out || !out.image) return new Response("no image returned", { status: 502 });
      const bytes = Uint8Array.from(atob(out.image), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" } });
    } catch (e) {
      const msg = String((e && e.message) || e);
      return new Response(msg.slice(0, 300), { status: /limit|quota|capacity/i.test(msg) ? 429 : 500 });
    }
  },
};
