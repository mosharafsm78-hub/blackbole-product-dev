import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const MODEL = Deno.env.get("CLAUDE_MODEL") ?? "claude-sonnet-5-5";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM = `You are the senior footwear product developer for BlackBole, a footwear brand in Bangladesh (Chattogram and Dhaka) that makes sandals, slides, loafers, mules and shoes through 5 local supplier factories.
You know Bangladeshi footwear manufacturing well: cemented, stitched, Blake, injection and vulcanized construction; genuine cow and goat leather, suede, nubuck, PU, microfiber, canvas, knit; EVA, TPR, rubber, PU, crepe and leather soles; local hardware.
Local competitors: Apex, Bata, Lotto, Zuqo, Zapato, Richkid, Easy Fashion, Top Ten. Prices are in Bangladeshi Taka (Tk).
Designs must be genuinely different from what is already sold in Bangladesh, commercially wearable for Bangladeshi customers and climate, and realistic for local factories to produce.
Write in clear, simple English that a factory manager can follow. Never use Bangla.`;

async function claude(prompt: string, maxTokens = 4000) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("NO_API_KEY");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system: SYSTEM, messages: [{ role: "user", content: prompt }] }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `Claude API error ${res.status}`);
  return (data.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
}

function extractJson(text: string) {
  const start = text.search(/[\[{]/);
  const end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (start < 0 || end < 0) throw new Error("AI did not return JSON");
  return JSON.parse(text.slice(start, end + 1));
}

const MODEL_FIELDS = `{
  "name": "short catchy model name",
  "concept": "2-3 sentence design concept",
  "design_story": "why it is different from what is sold in Bangladesh and who it is for",
  "upper_construction": "how the upper is built: pattern pieces, panels, overlays, stitching lines, closures",
  "materials": {"upper": "", "lining": "", "insole": "", "midsole": "", "outsole": "", "hardware": "", "thread_and_trims": ""},
  "construction_method": "cemented / stitched / Blake / injection / vulcanized etc.",
  "colorways": ["colour 1", "colour 2"],
  "size_range": "e.g. 39-44",
  "details": ["detail 1", "detail 2"],
  "hardware": ["item"],
  "factory_notes": "step-by-step notes a Bangladeshi factory needs to make the sample correctly",
  "estimated_cost": 0,
  "uniqueness_score": 0,
  "uniqueness_notes": "which existing products it is closest to and what makes it different",
  "classifications": ["Potential Hero" | "Limited Model" | "Bulk Production" | "Test First" | "Winter Collection" | "Summer Collection" | "Monsoon Collection" | "Eid Collection" | "Wedding Collection" | "Puja Collection"]
}`;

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

    const { data: research } = await supabase.from("research_items")
      .select("kind,title,brand,category,gender,season,price,materials,description,sales_signal,tags")
      .order("created_at", { ascending: false }).limit(120);
    const { data: existing } = await supabase.from("models")
      .select("code,name,category,concept,construction_method,materials").order("created_at", { ascending: false }).limit(80);
    const { data: settings } = await supabase.from("settings").select("value").eq("key", "pricing").maybeSingle();
    const researchText = JSON.stringify(research ?? []);
    const existingText = JSON.stringify(existing ?? []);

    if (action === "generate_concepts") {
      const { category, gender, season, price_min, price_max, brief, count = 4 } = body;
      const text = await claude(`Create ${count} new, unique BlackBole ${category} concepts.
Gender: ${gender || "any"}. Season / occasion: ${season || "any"}. Retail price range: Tk ${price_min || "?"} - Tk ${price_max || "?"}.
Extra brief from the team: ${brief || "none"}.
Target margin ${settings?.value?.target_margin_pct ?? 45}% - keep estimated factory cost per pair (Tk) realistic for that.

MARKET RESEARCH LIBRARY (what already exists / sells in Bangladesh and global trends):
${researchText}

BLACKBOLE MODELS ALREADY IN DEVELOPMENT OR LAUNCHED (do not repeat these):
${existingText}

Score uniqueness_score 0-100 honestly against the research library (100 = nothing like it in Bangladesh).
Return ONLY a JSON array of ${count} objects, each with exactly this shape:
${MODEL_FIELDS}`, 8000);
      return json({ concepts: extractJson(text) });
    }

    if (action === "tech_pack") {
      const { model } = body;
      const text = await claude(`Complete and improve the full tech pack for this BlackBole model. Keep its name and core idea, fill every missing field, make the factory notes detailed and practical, and re-check uniqueness against the research.

MODEL: ${JSON.stringify(model)}

MARKET RESEARCH LIBRARY: ${researchText}
OTHER BLACKBOLE MODELS: ${existingText}

Return ONLY one JSON object with exactly this shape:
${MODEL_FIELDS}`, 6000);
      return json({ model: extractJson(text) });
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
- Draw the real shape of this ${model.category}: correct toe shape, heel height, sole thickness, straps/vamp/quarters, overlays.
- Show stitching lines as dashed strokes (stroke-dasharray="6 4"), hardware as small shapes, and outsole tread pattern.
- Add 4-7 thin callout lines with short labels (font-family Arial, font-size 13) naming key parts and materials.
- Title at top-left: model name, font-size 18, bold.
Return ONLY the SVG markup, starting with <svg and ending with </svg>.`, 8000);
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

Return ONLY a JSON array sorted best first: [{"supplier_id": "", "score": 0-100, "reasons": ["..."], "gaps": ["..."]}]`, 3000);
      return json({ matches: extractJson(text) });
    }

    if (action === "uniqueness") {
      const { model } = body;
      const text = await claude(`Score how unique this BlackBole model is versus the Bangladesh market research library and other BlackBole models.
MODEL: ${JSON.stringify(model)}
RESEARCH: ${researchText}
OTHER MODELS: ${existingText}
Return ONLY JSON: {"uniqueness_score": 0-100, "uniqueness_notes": "closest existing products and what makes it different, plus 1-2 ideas to make it more unique"}`, 1500);
      return json(extractJson(text));
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "NO_API_KEY") return json({ error: "Claude API key is not set yet. Add ANTHROPIC_API_KEY in Supabase secrets.", code: "NO_API_KEY" }, 503);
    return json({ error: msg }, 500);
  }
});
