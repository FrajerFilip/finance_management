// Supabase Edge Function (zdarma ve Free tarifu): stáhne denní kurzovní lístek ČNB
// a vrátí ho jako JSON s CORS hlavičkami, aby ho aplikace mohla načíst z prohlížeče.
// Nasazení: supabase functions deploy cnb-rates --no-verify-jwt
const CNB = "https://www.cnb.cz/cs/financni-trhy/devizovy-trh/kurzy-devizoveho-trhu/kurzy-devizoveho-trhu/denni_kurz.txt";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const res = await fetch(CNB);
    if (!res.ok) throw new Error(`ČNB odpověděla ${res.status}`);
    const text = await res.text();
    return new Response(text, { headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
