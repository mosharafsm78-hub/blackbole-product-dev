import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const MODEL = Deno.env.get("CLAUDE_MODEL") ?? "claude-sonnet-5-5";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM = `You are the head of product development at BlackBole, a footwear brand in Chattogram and Dhaka, Bangladesh. BlackBole makes sandals, slides, loafers, mules and shoes through 5 local supplier factories and sells online (Meta ads to website, Messenger, WhatsApp) plus two experience centres.
You know Bangladeshi footwear manufacturing: cemented, stitched, Blake, injection and vulcanized construction; cow and goat leather, suede, nubuck, PU, microfiber, canvas, knit; EVA, TPR, rubber, PU, crepe, phylon and leather soles; locally made hardware.
Climate: hot pre-monsoon, long monsoon with flooded streets, mild winter. Customers are price sensitive (footwear inflation ~10%), expect comfort at every price, and buy heavily for Eid.
Your standard is HERO PRODUCTS: designs with clear evidence of demand, a visible difference from everything already sold in Bangladesh, realistic to produce locally, and a healthy margin. You would rather show 2 strong ideas than 6 average ones. Generic, safe, "seen it before" designs are failures.
FOREIGN SIGNALS: the market data includes "foreign_signals" — new launches, sell-outs and materials from 100+ brands in India, Pakistan, South-East Asia, Europe, the USA and Australia. Treat them as early warnings of what will reach Bangladesh in 6-18 months. Take the direction (a silhouette family, a sole trend, a material, a comfort idea) and design BlackBole's OWN version for Bangladeshi feet, climate, prices and factories. Never copy a foreign product: no same shape plus same details plus same name. When you use a foreign signal, name it as evidence ("trend: <brand>, <region>").
Always ground claims in the market data you are given (name brands, products and prices). Write in clear, simple English a factory manager can follow. Never use Bangla. Anything in factory_notes, materials, details or hardware is sent to several competing factories: never name a factory, supplier, market area or competitor there, and never include prices.`;

async function claude(prompt: string, maxTokens = 4000, system = SYSTEM) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("NO_API_KEY");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages: [{ role: "user", content: prompt }] }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `Claude API error ${res.status}`);
  return (data.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
}

function sliceJson(text: string) {
  const start = text.search(/[\[{]/);
  const end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (start < 0 || end < 0) throw new Error(`AI did not return JSON. Reply began: ${text.slice(0, 160)}`);
  return text.slice(start, end + 1);
}
// Parse the model's JSON; if it has a formatting slip (stray quote, trailing comma), ask the model once to repair it.
async function extractJson(text: string): Promise<any> {
  const raw = sliceJson(text);
  try { return JSON.parse(raw); } catch { /* repair below */ }
  try { return JSON.parse(raw.replace(/,\s*([}\]])/g, "$1")); } catch { /* ask model */ }
  const fixed = await claude(`The text below was meant to be valid JSON but has a syntax error (for example an unescaped double quote inside a string, or a trailing comma). Return the SAME content as strictly valid JSON. Do not change, add or remove any information. Output only the JSON.\n\n${raw}`, 12000, "You repair malformed JSON. Output only valid JSON.");
  return JSON.parse(sliceJson(fixed));
}

const MODEL_FIELDS = `{
  "name": "short memorable model name",
  "concept": "2-3 sentences: what it is and the one idea that makes it different",
  "design_story": "who buys it, when they wear it, and why it beats what they can buy today",
  "upper_construction": "how the upper is built: pattern pieces, panels, overlays, stitching lines, closures",
  "materials": {"upper": "", "lining": "", "insole": "", "midsole": "", "outsole": "", "hardware": "", "thread_and_trims": ""},
  "construction_method": "cemented / stitched / Blake / injection / vulcanized etc.",
  "colorways": ["colour 1", "colour 2"],
  "size_range": "e.g. 39-44",
  "details": ["detail 1", "detail 2"],
  "hardware": ["item"],
  "factory_notes": "step-by-step notes a Bangladeshi factory needs to make the sample correctly. This goes to several competing factories for quotes, so NEVER name any factory, supplier, market or competitor brand, and NEVER give prices or cost targets here",
  "estimated_cost": 0,
  "target_price": 0,
  "evidence": ["specific market facts from the data that prove demand, naming brand/product/price"],
  "closest_existing": ["the 2-3 most similar products already sold in Bangladesh (brand + product)"],
  "foreign_inspiration": "which foreign trend signal inspired it (brand, region, product) and what BlackBole changed, or empty if none",
  "difference": "exactly what is different from those closest products",
  "market_fit": {"age_range": "e.g. 22-38", "customer": "who exactly buys it (job, lifestyle, income level, city)", "purpose": "the main job this shoe does for them", "occasions": ["specific occasions"], "styling": "what they wear it with", "why_people_love_it": "the emotional and practical reason it will be popular"},
  "uniqueness_score": 0,
  "uniqueness_notes": "short summary of closest products and the difference",
  "classifications": ["Potential Hero" | "Limited Model" | "Bulk Production" | "Test First" | "Winter Collection" | "Summer Collection" | "Monsoon Collection" | "Eid Collection" | "Wedding Collection" | "Puja Collection" | "Core Line" | "Premium Line"]
}`;

const RUBRIC = `Score each criterion 0-10, strictly. 10 is rare.
- demand: is there hard evidence in the market data that people buy this type/price (sold-outs, many listings at that price, season insights, trends already arriving in Bangladesh, or the same direction selling out at foreign brands in India, Pakistan, Asia or Europe)? Vague trend talk scores low.
- uniqueness: how clearly different is it from the closest products already sold in Bangladesh? A recolour or small tweak of an existing product scores 0-3. Also check the foreign_signals: if the concept is a near-copy of a foreign product (same silhouette plus the same signature details), uniqueness scores 0-2 and the verdict must name that foreign product.
- feasibility: can BlackBole's suppliers make it with their listed methods and materials, at the stated cost, without exotic tooling?
- margin: at the target price, is the estimated cost realistic and the margin at or above target?
- wearability: comfortable and practical for Bangladeshi heat, rain and roads; easy to style with what people wear (panjabi, shirts, jeans, saree, kurti).
- popularity and fit: is the target customer (age, lifestyle) clearly defined, and is the purpose real for them? Fold this into demand and wearability.
- hero: overall, could this become a best-seller that defines BlackBole for a season?
A concept PASSES only if every criterion is at least 6 AND the total is at least 42 out of 60. Be harsh: most first ideas should fail.`;

async function context(supabase: any, category: string | null) {
  const [{ data: digest }, { data: existing }, { data: suppliers }, { data: settings }] = await Promise.all([
    supabase.rpc("market_digest", { cat: category }),
    supabase.from("models").select("code,name,category,concept,materials,status").order("created_at", { ascending: false }).limit(80),
    supabase.from("suppliers").select("name,categories,strongest_in,construction_methods,upper_materials,linings,insoles,outsoles,custom_sole_mold,detailing,hardware,price_sandal_pu,price_sandal_leather,price_loafer_pu,price_loafer_leather,price_shoe_pu,price_shoe_leather").eq("active", true),
    supabase.from("settings").select("value").eq("key", "pricing").maybeSingle(),
  ]);
  return {
    digest: JSON.stringify(digest ?? {}),
    existing: JSON.stringify(existing ?? []),
    suppliers: JSON.stringify(suppliers ?? []),
    margin: settings?.value?.target_margin_pct ?? 45,
    overhead: settings?.value?.overhead_per_pair ?? 150,
  };
}

async function critique(concepts: any[], ctx: any, brief: string) {
  const text = await claude(`You are BlackBole's product review board. Review these concepts against the real market data and BlackBole's suppliers. ${RUBRIC}
Target margin: ${ctx.margin}% after Tk ${ctx.overhead} overhead per pair.
Brief: ${brief}

MARKET DATA FOR THIS CATEGORY (real Bangladeshi products scraped from competitor stores, research notes, and foreign_signals from 100+ foreign brands):
${ctx.digest}

BLACKBOLE SUPPLIERS (what they can make):
${ctx.suppliers}

BLACKBOLE MODELS ALREADY IN DEVELOPMENT:
${ctx.existing}

CONCEPTS TO REVIEW (index = position):
${JSON.stringify(concepts.map((c, i) => ({ index: i, ...c })))}

Return ONLY valid JSON (escape any double quotes inside text values, no trailing commas): a JSON array, one entry per concept: [{"index": 0, "scores": {"demand":0,"uniqueness":0,"feasibility":0,"margin":0,"wearability":0,"hero":0}, "total": 0, "pass": true, "verdict": "2-3 sentence honest verdict naming the closest competing product", "fix": "the single change that would most improve it"}]`, 16000);
  return await extractJson(text);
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
    if (!prof || prof.role === "pending") return json({ error: "Your account is waiting for admin approval" }, 403);

    const body = await req.json();
    const action = body.action as string;

    if (action === "status") return json({ ai: !!Deno.env.get("ANTHROPIC_API_KEY"), model: MODEL });

    if (action === "generate_concepts") {
      const { category, gender, season, price_min, price_max, brief, count = 4 } = body;
      const ctx = await context(supabase, category);
      const candidates = Math.min(6, Number(count) + 2);
      const briefText = `${category} for ${gender || "any"}, ${season || "any season"}, retail Tk ${price_min || "?"}-${price_max || "?"}. Team direction: ${brief || "none"}.`;

      // Stage 1: generate more candidates than needed (stage 2 is the "critique_concepts" action)
      const genText = await claude(`Design ${candidates} new BlackBole ${category} concepts. ${briefText}
Target margin ${ctx.margin}% after Tk ${ctx.overhead} overhead per pair, so estimated factory cost must leave that margin at the target price.

Before designing, study the market data: which price bands are crowded, what sells out, which materials everyone uses, what the newest listings are, and what BlackBole already sells. Find the GAPS — things customers clearly want that nobody in Bangladesh offers well — and design into those gaps. Every concept must be meaningfully different from each other. Every concept must be UNIQUE (nothing like it sold in Bangladesh), PROFITABLE (at or above target margin) and POPULAR (clear evidence people want it), and must say exactly who it is for (age range, customer type), its purpose and the occasions to wear it.

MARKET DATA FOR THIS CATEGORY (real Bangladeshi products scraped from competitor stores, research notes, and foreign_signals from 100+ foreign brands):
${ctx.digest}

BLACKBOLE SUPPLIERS (only design what these factories can make):
${ctx.suppliers}

BLACKBOLE MODELS ALREADY IN DEVELOPMENT (do not repeat):
${ctx.existing}

Return ONLY valid JSON (escape any double quotes inside text values, no trailing commas): a JSON array of ${candidates} objects, each exactly this shape:
${MODEL_FIELDS}`, 24000);
      return json({ candidates: await extractJson(genText), brief: briefText });
    }

    if (action === "critique_concepts") {
      const { concepts: list, brief, category, count = 4 } = body;
      const ctx = await context(supabase, category);
      const reviews = await critique(list, ctx, brief);
      const byIdx = new Map(reviews.map((r: any) => [r.index, r]));
      const scored = list.map((c: any, i: number) => {
        const r: any = byIdx.get(i) || { verdict: "Not reviewed (review board reply incomplete). Run the review again.", pass: false };
        const s = r.scores || {};
        const total = r.total ?? Object.values(s).reduce((a: number, b: any) => a + Number(b || 0), 0);
        const pass = r.pass ?? (Object.values(s).every((v: any) => Number(v) >= 6) && total >= 42);
        return { ...c, scores: s, hero_score: Math.round((Number(total) / 60) * 100), pass, verdict: r.verdict, fix: r.fix };
      }).sort((a: any, b: any) => b.hero_score - a.hero_score);
      const passed = scored.filter((c: any) => c.pass).slice(0, Number(count));
      const rejected = scored.filter((c: any) => !passed.includes(c));
      return json({ concepts: passed, rejected, reviewed: scored.length });
    }

    if (action === "review") {
      const { model } = body;
      const ctx = await context(supabase, model.category);
      const [r] = await critique([model], ctx, `${model.category}, target price Tk ${model.target_price ?? "?"}`);
      const s = r?.scores || {};
      const total = r?.total ?? Object.values(s).reduce((a: number, b: any) => a + Number(b || 0), 0);
      return json({ scores: s, hero_score: Math.round((Number(total) / 60) * 100), pass: r?.pass, verdict: r?.verdict, fix: r?.fix });
    }

    if (action === "tech_pack") {
      const { model } = body;
      const ctx = await context(supabase, model.category);
      const text = await claude(`Complete and improve the full tech pack for this BlackBole model. Keep its name and core idea, fill every missing field, make the factory notes detailed and practical, and re-check evidence and uniqueness against the market data.

MODEL: ${JSON.stringify(model)}

MARKET DATA: ${ctx.digest}
SUPPLIERS: ${ctx.suppliers}
OTHER BLACKBOLE MODELS: ${ctx.existing}

Return ONLY valid JSON (escape any double quotes inside text values): one JSON object with exactly this shape:
${MODEL_FIELDS}`, 16000);
      return json({ model: await extractJson(text) });
    }

    if (action === "sketch") {
      const { model } = body;
      const text = await claude(`Draw a clean footwear technical flat sketch (factory tech-pack style) for this model as a single SVG.

MODEL: ${JSON.stringify({
        name: model.name, category: model.category, concept: model.concept, upper_construction: model.upper_construction,
        materials: model.materials, construction_method: model.construction_method, details: model.details, hardware: model.hardware,
      })}

Rules:
- viewBox="0 0 1200 520", white background rect, black line art (stroke #111, stroke-width 2, no fill except very light grey #f2f2f2 for sole areas).
- Three views side by side with small uppercase labels under each: "LATERAL SIDE VIEW" (x 0-560), "TOP VIEW" (x 600-860), "OUTSOLE VIEW" (x 900-1180).
- Draw the real shape of this ${model.category}: correct toe shape, heel height, sole thickness, straps/vamp/quarters, overlays. It must look like a real shoe drawn by a pattern maker, with correct proportions (a men's shoe is roughly 2.7x longer than it is tall at the heel).
- Show stitching lines as dashed strokes (stroke-dasharray="6 4"), hardware as small shapes, and outsole tread pattern.
- Add 4-7 thin callout lines with short labels (font-family Arial, font-size 13) naming key parts and materials.
- Title at top-left: model name, font-size 18, bold.
Return ONLY the SVG markup, starting with <svg and ending with </svg>.`, 9000, "You are an expert footwear pattern maker and technical illustrator. You draw precise, proportionally correct technical flats in SVG.");
      const m = text.match(/<svg[\s\S]*<\/svg>/i);
      if (!m) throw new Error("AI did not return a sketch");
      return json({ svg: m[0] });
    }

    if (action === "match") {
      const { model } = body;
      const { data: suppliers } = await supabase.from("suppliers").select("*").eq("active", true);
      const text = await claude(`Rank BlackBole's suppliers for producing this model. Judge by: category expertise, construction method, every material (upper, lining, insole, outsole), detailing, hardware, custom sole mold need, price range vs target cost, and the model's classification (Bulk Production needs capacity; Limited Model needs craftsmanship).

MODEL: ${JSON.stringify(model)}
SUPPLIERS: ${JSON.stringify(suppliers ?? [])}

Return ONLY valid JSON (escape any double quotes inside text values, no trailing commas): a JSON array sorted best first: [{"supplier_id": "", "score": 0-100, "reasons": ["..."], "gaps": ["..."]}]`, 3000);
      return json({ matches: await extractJson(text) });
    }

    if (action === "uniqueness") {
      const { model } = body;
      const ctx = await context(supabase, model.category);
      const text = await claude(`Score how unique this BlackBole model is versus the real Bangladeshi products in the market data and other BlackBole models.
MODEL: ${JSON.stringify(model)}
MARKET DATA: ${ctx.digest}
OTHER MODELS: ${ctx.existing}
Return ONLY valid JSON: {"uniqueness_score": 0-100, "uniqueness_notes": "closest existing products (brand + product + price) and what makes it different, plus 1-2 ideas to make it more unique"}`, 1500);
      return json(await extractJson(text));
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "NO_API_KEY") return json({ error: "Claude API key is not set yet. Add ANTHROPIC_API_KEY in Supabase secrets.", code: "NO_API_KEY" }, 503);
    return json({ error: msg }, 500);
  }
});
