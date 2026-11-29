/**
 * OPT-IN accuracy eval for meal-photo estimates. Calls the REAL Anthropic API and costs money.
 * Never runs in CI.
 *
 *   npm run eval:photos            # dry run: counts photos and estimates the cost
 *   npm run eval:photos -- --yes   # actually calls the API
 *
 * Put photos in eval/photos/ and their known values in eval/photos/labels.json:
 *   [{ "file": "milanesa.jpg", "note": "", "kcal": 650, "protein_g": 40, "carbs_g": 45,
 *      "fat_g": 32, "fiber_g": 3 }]
 * The photos are personal data and are git-ignored.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { estimateMeal } from "../src/lib/ai/meal-estimate";
import { sniffImageType } from "../src/lib/meals/image";
import { midpoints, totalsOf } from "../src/lib/meals/totals";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const DIR = "eval/photos";
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
// Claude Opus 5.5 list prices, USD per million tokens. Update if the model or prices change.
const PRICE = { input: 4, output: 20 };
const ROUGH_TOKENS_PER_PHOTO = { input: 2500, output: 1500 }; // dry-run estimate only

const labelSchema = z.array(
  z.object({
    file: z.string(),
    note: z.string().optional().default(""),
    kcal: z.number(),
    protein_g: z.number(),
    carbs_g: z.number(),
    fat_g: z.number(),
    fiber_g: z.number(),
  }),
);

const MACROS = ["kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"] as const;
type Macro = (typeof MACROS)[number];
const TOTAL_KEY = {
  kcal: "kcal",
  protein_g: "protein",
  carbs_g: "carbs",
  fat_g: "fat",
  fiber_g: "fiber",
} as const;

async function main() {
  const labelsPath = path.join(DIR, "labels.json");
  if (!existsSync(labelsPath)) {
    console.error(`Missing ${labelsPath}. See the comment at the top of this script.`);
    process.exit(1);
  }
  const labels = labelSchema.parse(JSON.parse(readFileSync(labelsPath, "utf8")));
  const rough =
    (labels.length *
      (ROUGH_TOKENS_PER_PHOTO.input * PRICE.input + ROUGH_TOKENS_PER_PHOTO.output * PRICE.output)) /
    1e6;
  console.log(
    `${labels.length} labelled photos · model ${MODEL} · rough cost ≈ US$${rough.toFixed(2)}`,
  );
  if (!process.argv.includes("--yes")) {
    console.log("Dry run. Re-run with --yes to call the API.");
    return;
  }

  const client = new Anthropic();
  const errors: Record<Macro, number[]> = {
    kcal: [],
    protein_g: [],
    carbs_g: [],
    fat_g: [],
    fiber_g: [],
  };
  const inRange: Record<Macro, number> = {
    kcal: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
  };
  let tokensIn = 0;
  let tokensOut = 0;
  let scored = 0;

  for (const label of labels) {
    const bytes = new Uint8Array(readFileSync(path.join(DIR, label.file)));
    const mediaType = sniffImageType(bytes);
    if (!mediaType) {
      console.log(`- ${label.file}: skipped (not JPEG/WebP)`);
      continue;
    }
    const r = await estimateMeal(client, MODEL, {
      imageBase64: Buffer.from(bytes).toString("base64"),
      mediaType,
      note: label.note || null,
    });
    if (r.usage) {
      tokensIn += r.usage.input_tokens;
      tokensOut += r.usage.output_tokens;
    }
    if (r.status !== "ok") {
      console.log(`- ${label.file}: ${r.status}`);
      continue;
    }
    scored++;
    const totals = totalsOf(r.estimate.items);
    const mid = midpoints(totals);
    const parts = MACROS.map((m) => {
      const key = TOTAL_KEY[m];
      errors[m].push(mid[key] - label[m]);
      if (label[m] >= totals[key].low && label[m] <= totals[key].high) inRange[m]++;
      return `${m} ${Math.round(mid[key])} (real ${label[m]})`;
    });
    console.log(`- ${label.file}: ${parts.join(" · ")} · confianza ${r.estimate.confidence}`);
  }

  console.log(`\nScored ${scored}/${labels.length}`);
  for (const m of MACROS) {
    const e = errors[m];
    if (!e.length) continue;
    const mae = e.reduce((a, b) => a + Math.abs(b), 0) / e.length;
    const bias = e.reduce((a, b) => a + b, 0) / e.length;
    const pct = Math.round((inRange[m] / e.length) * 100);
    console.log(
      `${m.padEnd(10)} mean abs error ${mae.toFixed(1)} · bias ${bias >= 0 ? "+" : ""}${bias.toFixed(1)} · real value inside range ${pct}%`,
    );
  }
  const cost = (tokensIn * PRICE.input + tokensOut * PRICE.output) / 1e6;
  const perPhoto = cost / Math.max(1, labels.length);
  console.log(
    `\nTokens in ${tokensIn} · out ${tokensOut} · cost US$${cost.toFixed(3)} · per photo US$${perPhoto.toFixed(4)}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
