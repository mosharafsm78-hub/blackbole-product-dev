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

// Footwear filter: trust the store's own product type first, then the title, then tags.
const FOOT = /\b(shoes?|sandals?|loafers?|slides?|slippers?|boots?|booties|sneakers?|mules?|clogs?|moccasins?|oxfords?|derby|derbies|chappals?|kolhapuris?|flip ?flops?|espadrilles?|brogues?|monk ?straps?|heels?|wedges?|pumps?|ballerinas?|ballet flats?|flats|juta|juttis?|khussas?|mojaris?|peshawaris?|kito|footwear|keds|chelsea|sabots?|trainers?|stilettos?|slingbacks?|mary ?janes?|slip-?ons?|lace-?ups?|derbys|flat|ballets?|dress shoes?|formals?|sports? shoes?|running|walking)\b/i
const STRONG = /\b(shoes?|sandals?|sneakers?|slippers?|loafers?|boots?|heels?|mules?|clogs?|flats|chappals?|footwear|wedges?|pumps?|slides?|moccasins?|oxfords?|stilettos?|espadrilles?|lace-?ups?|derbys?|brogues?|trainers?|sneaker)\b/i
const NONFOOT = /\b(toys?|dolls?|puzzles?|lego|building blocks?|jackets?|coats?|totes?|backpacks?|bags?|handbags?|clutch(es)?|wallets?|belts?|cuffs?|hoodies?|sweaters?|sweatshirts?|shirts?|t-?shirts?|tees?|tops?|kurtas?|kurtis?|dress|dresses|skirts?|trousers?|pants|jeans|bootcut|shorts|leggings?|socks?|caps?|hats?|beanies?|scarf|scarves|gloves?|perfumes?|fragrances?|candles?|mugs?|cups?|bottles?|keychains?|key ?rings?|gift ?cards?|vouchers?|watch|watches|sunglasses|jewell?ery|necklaces?|bracelets?|earrings?|polish|cleaner|brush|brushes|laces?|insoles?|shoe ?(trees?|horns?|care|cream)|dupattas?|stoles?|shawls?|blazers?|vests?|suits?|pyjamas?|pajamas?|underwear|boxers?|swimwear|shipping|protection|warranty|insurance|donation|deposit|gift ?box|cushions?|chairs?|scooters?|bikes?|cars?|accessor(y|ies)|apparel|clothing|unstitched|lawn|fabric)\b/i
const HARD = /\b(toys?|dolls?|puzzles?|building blocks?|jackets?|coats?|totes?|backpacks?|bags?|handbags?|clutch(es)?|wallets?|belts?|socks?|polish|cleaner|brush|brushes|laces?|insoles?|shoe ?(trees?|horns?|care|cream)|gift ?cards?|shipping|protection|warranty|dupattas?|jeans|shirts?|t-?shirts?|hoodies?|sweaters?|perfumes?|scooters?|cars?)\b/i
const isFootwear = (p: any) => {
  const type = (p.product_type || '').trim(), title = p.title || ''
  if (type && FOOT.test(type) && (STRONG.test(type) || !NONFOOT.test(type))) return !(HARD.test(title) && !STRONG.test(title))
  if (type && NONFOOT.test(type)) return false
  if (NONFOOT.test(title) && !STRONG.test(title)) return false
  if (FOOT.test(title)) return true
  const tags = (p.tags || []).join(' ')
  return FOOT.test(tags) && !NONFOOT.test(tags.replace(/accessor(y|ies)/gi, ''))
}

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

const strip = (h: string | null) => (h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&amp;/g, " ").replace(/\s+/g, " ").trim();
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


// ---- Spec extraction: read "Upper: ...", "Outsole: ..." style lines from product descriptions ----
const SPEC_KEYS: [string, RegExp][] = [
  ["upper", /\b(upper(?: material)?|outer material|upper leather)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ["lining", /\b(lining(?: material)?|inner lining)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ["insole", /\b(insole|footbed|sock ?liner|inner ?sole)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ["midsole", /\b(midsole)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ["outsole", /\b(outsole|sole(?: material)?|bottom)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ["closure", /\b(closure(?: type)?|fastening)\s*[:\-–]\s*([^\n|;•]{2,40})/i],
  ["construction", /\b(construction|technology|process)\s*[:\-–]\s*([^\n|;•]{2,50})/i],
  ["heel", /\b(heel height|heel)\s*[:\-–]\s*([^\n|;•]{1,30})/i],
  ["colour", /\b(colou?r)\s*[:\-–]\s*([^\n|;•]{2,30})/i],
];
function specLines(html: string | null) {
  // keep line breaks so each spec line is separate
  return (html || "").replace(/<\s*(br|\/p|\/li|\/div|\/tr|\/h\d)[^>]*>/gi, "\n").replace(/<\/t[dh]>\s*<t[dh][^>]*>/gi, ": ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&amp;/g, " ").replace(/[ \t]+/g, " ");
}
function extractSpec(html: string, tags: string[]) {
  const text = specLines(html) + "\n" + tags.join("\n");
  const spec: Record<string, string> = {};
  for (const [k, re] of SPEC_KEYS) {
    const m = text.match(re);
    if (m) spec[k] = m[2].trim().replace(/\s+/g, " ").replace(/[.,]$/, "");
  }
  return spec;
}
function tierOf(spec: Record<string, string>, mats: string | null, price: number | null) {
  const up = `${spec.upper || ""} ${mats || ""}`.toLowerCase();
  const lin = `${spec.lining || ""} ${spec.insole || ""}`.toLowerCase();
  const leatherUpper = /(genuine|cow|goat|full ?grain|nubuck|suede|leather)/.test(up) && !/(pu|faux|synthetic|artificial|vegan) ?leather/.test(up);
  const leatherInside = /leather/.test(lin) && !/(pu|synthetic)/.test(lin);
  if ((leatherUpper && leatherInside) || (price ?? 0) >= 5000) return "premium";
  if (leatherUpper || (price ?? 0) >= 2500) return "mid";
  return "value";
}

async function getJson(url: string, tries = 4): Promise<any> {
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 BlackBoleResearch", "Accept": "application/json" }, signal: ctrl.signal });
      if (res.status === 429 && i < tries - 1) { await new Promise((r) => setTimeout(r, 2500 * (i + 1))); continue; }
      const ct = res.headers.get("content-type") || "";
      if (!res.ok || !ct.includes("json")) return { ok: false, status: res.status };
      return { ok: true, data: await res.json() };
    } finally { clearTimeout(t); }
  }
  return { ok: false, status: 429 };
}

async function wooProducts(domain: string) {
  const out: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const r: any = await getJson(`https://${domain}/wp-json/wc/store/v1/products?per_page=100&page=${page}`);
    if (!r.ok || !Array.isArray(r.data)) { if (page === 1) return null; break; }
    for (const w of r.data) {
      const unit = Math.pow(10, w.prices?.currency_minor_unit ?? 0);
      const price = Number(w.prices?.price ?? 0) / unit;
      const regular = Number(w.prices?.regular_price ?? 0) / unit;
      out.push({
        id: w.id, title: w.name, handle: null, permalink: w.permalink,
        product_type: (w.categories || []).map((c: any) => c.name).join(" "),
        tags: [...(w.tags || []).map((t: any) => t.name), ...(w.categories || []).map((c: any) => c.name)],
        body_html: `${w.short_description || ""}\n${w.description || ""}\n${(w.attributes || []).map((a: any) => `${a.name}: ${(a.terms || []).map((t: any) => t.name).join(", ")}`).join("\n")}`,
        variants: [{ price, compare_at_price: regular > price ? regular : null, available: w.is_in_stock !== false, option1: null }],
        images: (w.images || []).map((i: any) => ({ src: i.src })),
        published_at: null, created_at: null,
      });
    }
    if (r.data.length < 100) break;
  }
  return out;
}

async function scanStore(supabase: any, src: any) {
  let items: any[] = [];
  let platform = "shopify";
  const probe: any = await getJson(`https://${src.domain}/products.json?limit=1`);
  if (!probe.ok) {
    const woo = await wooProducts(src.domain);
    if (!woo) throw new Error(`No public catalogue (HTTP ${probe.status ?? "?"})`);
    items = woo; platform = "woocommerce";
  }
  if (platform === "shopify") {
  const maxPages = src.region && src.region !== "Bangladesh" ? 4 : 10;
  for (let page = 1; page <= maxPages; page++) {
    const r: any = await getJson(`https://${src.domain}/products.json?limit=250&page=${page}`);
    if (!r.ok) break;
    const products = r.data.products || [];
    if (!products.length) break;
    items.push(...products);
    if (products.length < 250) break;
  }
  }

  const now = new Date().toISOString();
  const rows = items.filter(isFootwear).map((p) => {
    const variants = p.variants || [];
    const prices = variants.map((v: any) => Number(v.price)).filter((n: number) => n > 0);
    const compares = variants.map((v: any) => Number(v.compare_at_price)).filter((n: number) => n > 0);
    const price = prices.length ? Math.min(...prices) : null;
    const compare = compares.length ? Math.max(...compares) : null;
    const anyAvail = variants.some((v: any) => v.available !== false);
    const sizes = [...new Set(variants.map((v: any) => v.option1).filter(Boolean))].slice(0, 12).join(" ");
    const desc = strip(p.body_html).slice(0, 600);
    const hay = `${p.title} ${p.product_type} ${(p.tags || []).join(" ")} ${desc}`;
    const spec = extractSpec(p.body_html || "", p.tags || []);
    const mats = materials(hay);
    const signals = [];
    if (!anyAvail) signals.push("Sold out on all sizes");
    if (compare && price && compare > price) signals.push(`Discounted ${Math.round((1 - price / compare) * 100)}% from ${src.currency && src.currency !== "BDT" ? src.currency + " " : "Tk "}${compare}`);
    if (p.published_at) signals.push(`Listed ${p.published_at.slice(0, 10)}`);
    return {
      ext_id: `${src.domain}:${p.id}`,
      kind: src.is_own ? "own_model" : (src.region && src.region !== "Bangladesh") ? "foreign_product" : "competitor_product",
      region: src.region || "Bangladesh", currency: src.currency || "BDT",
      title: p.title?.slice(0, 200),
      brand: src.brand,
      category: category(`${p.product_type} ${p.title} ${(p.tags || []).join(" ")}`),
      gender: gender(hay),
      price,
      compare_price: compare,
      in_stock: anyAvail,
      materials: [spec.upper && `Upper ${spec.upper}`, spec.outsole && `Sole ${spec.outsole}`].filter(Boolean).join("; ") || mats,
      spec,
      quality_tier: tierOf(spec, mats, (src.currency || "BDT") === "BDT" ? price : null),
      description: [desc, sizes ? `Sizes/options: ${sizes}` : ""].filter(Boolean).join(" ").slice(0, 900),
      sales_signal: signals.join(". ") || null,
      image_url: p.images?.[0]?.src ?? null,
      source_url: p.permalink || `https://${src.domain}/products/${p.handle}`,
      tags: (p.tags || []).slice(0, 12),
      launched_at: p.published_at ?? p.created_at ?? null,
      last_seen: now,
    };
  });

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from("research_items").upsert(rows.slice(i, i + 200), { onConflict: "ext_id" });
    if (error) throw new Error(error.message);
  }
  return { total: items.length, footwear: rows.length, platform };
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
