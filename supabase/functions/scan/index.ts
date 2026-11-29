import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Market scanner: pulls full public product catalogues from footwear stores
// (Shopify /products.json) into the research library. Re-runnable: updates
// price, stock and last-seen on every scan.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const FOOTWEAR = /(shoe|sandal|loafer|slide|slipper|boot|sneaker|mule|clog|moccasin|oxford|derby|chappal|kolhapuri|flip ?flop|espadrille|brogue|monk|heel|wedge|pump|ballerina|flat|juta|footwear|kito|keds|chelsea|sabot)/i;
const NOT_FOOTWEAR = /(sock|polish|lace only|shoe tree|insole only|bag|wallet|belt|t-?shirt|shirt|pant|perfume|cap\b)/i;

const CATS: [RegExp, string][] = [
  [/kolhapuri/i, "Kolhapuri"], [/clog|sabot/i, "Clog"], [/mule|backless/i, "Mule"],
  [/slide|slipper|flip ?flop|chappal/i, "Slide"], [/sandal|toe ?post|thong/i, "Sandal"],
  [/loafer|moccasin|penny|tassel|horsebit|slip-?on/i, "Loafer"], [/boot|chelsea/i, "Boot"],
  [/sneaker|keds|trainer|running|sports? shoe|canvas/i, "Sneaker"],
  [/oxford|derby|brogue|monk|formal|dress shoe|official/i, "Formal Shoe"],
  [/heel|wedge|pump|stiletto/i, "Heels"], [/ballerina|flat/i, "Flat"],
  [/shoe|casual/i, "Casual Shoe"],
];
const MATS = ["genuine leather", "cow leather", "goat leather", "leather", "suede", "nubuck", "patent", "pu", "synthetic", "microfiber", "canvas", "mesh", "knit", "rubber", "tpr", "eva", "phylon", "crepe", "cork", "pvc", "memory foam", "latex"];

const strip = (h = "") => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&amp;/g, " ").replace(/\s+/g, " ").trim();
function category(t: string) { for (const [re, c] of CATS) if (re.test(t)) return c; return "Other"; }
function gender(t: string) {
  if (/\b(women|woman|ladies|lady|girl|female)/i.test(t)) return "Women";
  if (/\b(kid|child|boy|baby|junior)/i.test(t)) return "Kids";
  if (/\b(men|man|gents|male)\b/i.test(t)) return "Men";
  if (/unisex/i.test(t)) return "Unisex";
  return null;
}
function materials(t: string) {
  const low = ` ${t.toLowerCase()} `;
  const found = MATS.filter((m) => low.includes(m.length <= 3 ? ` ${m} ` : m));
  return [...new Set(found)].slice(0, 6).join(", ") || null;
}

async function scanStore(supabase: any, src: any) {
  const items: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://${src.domain}/products.json?limit=250&page=${page}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    let res: Response;
    try { res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 BlackBoleResearch" }, signal: ctrl.signal }); }
    finally { clearTimeout(t); }
    if (!res.ok) { if (page === 1) throw new Error(`HTTP ${res.status} (not a public Shopify catalogue)`); break; }
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("json")) { if (page === 1) throw new Error("No public product catalogue"); break; }
    const data = await res.json();
    const products = data.products || [];
    if (!products.length) break;
    items.push(...products);
    if (products.length < 250) break;
  }

  const now = new Date().toISOString();
  const rows = items.filter((p) => {
    const hay = `${p.title} ${p.product_type} ${(p.tags || []).join(" ")}`;
    return FOOTWEAR.test(hay) && !NOT_FOOTWEAR.test(p.title);
  }).map((p) => {
    const variants = p.variants || [];
    const prices = variants.map((v: any) => Number(v.price)).filter((n: number) => n > 0);
    const compares = variants.map((v: any) => Number(v.compare_at_price)).filter((n: number) => n > 0);
    const price = prices.length ? Math.min(...prices) : null;
    const compare = compares.length ? Math.max(...compares) : null;
    const anyAvail = variants.some((v: any) => v.available !== false);
    const sizes = [...new Set(variants.map((v: any) => v.option1).filter(Boolean))].slice(0, 12).join(" ");
    const desc = strip(p.body_html).slice(0, 600);
    const hay = `${p.title} ${p.product_type} ${(p.tags || []).join(" ")} ${desc}`;
    const signals = [];
    if (!anyAvail) signals.push("Sold out on all sizes");
    if (compare && price && compare > price) signals.push(`Discounted ${Math.round((1 - price / compare) * 100)}% from Tk ${compare}`);
    if (p.published_at) signals.push(`Listed ${p.published_at.slice(0, 10)}`);
    return {
      ext_id: `${src.domain}:${p.id}`,
      kind: src.is_own ? "own_model" : "competitor_product",
      title: p.title?.slice(0, 200),
      brand: src.brand,
      category: category(`${p.product_type} ${p.title} ${(p.tags || []).join(" ")}`),
      gender: gender(hay),
      price,
      compare_price: compare,
      in_stock: anyAvail,
      materials: materials(hay),
      description: [desc, sizes ? `Sizes/options: ${sizes}` : ""].filter(Boolean).join(" ").slice(0, 900),
      sales_signal: signals.join(". ") || null,
      image_url: p.images?.[0]?.src ?? null,
      source_url: `https://${src.domain}/products/${p.handle}`,
      tags: (p.tags || []).slice(0, 12),
      launched_at: p.published_at ?? p.created_at ?? null,
      last_seen: now,
    };
  });

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from("research_items").upsert(rows.slice(i, i + 200), { onConflict: "ext_id" });
    if (error) throw new Error(error.message);
  }
  return { total: items.length, footwear: rows.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Not signed in" }, 401);
    const { data: prof } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (!prof || prof.role === "pending") return json({ error: "Waiting for admin approval" }, 403);

    const body = await req.json().catch(() => ({}));
    let q = supabase.from("scan_sources").select("*").eq("enabled", true);
    if (body.source_id) q = q.eq("id", body.source_id);
    const { data: sources } = await q;

    const results = await Promise.all((sources || []).map(async (src: any) => {
      try {
        const r = await scanStore(supabase, src);
        await supabase.from("scan_sources").update({ last_scan: new Date().toISOString(), last_count: r.footwear, last_error: null }).eq("id", src.id);
        return { domain: src.domain, brand: src.brand, ...r };
      } catch (e) {
        const msg = (e as Error).name === "AbortError" ? "Timed out" : (e as Error).message;
        await supabase.from("scan_sources").update({ last_scan: new Date().toISOString(), last_error: msg }).eq("id", src.id);
        return { domain: src.domain, brand: src.brand, error: msg };
      }
    }));
    return json({ results });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
