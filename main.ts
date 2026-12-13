// Token Radar entrypoint: snapshot in, ranked board + dashboard out.
// Deterministic and offline: no clock, no randomness, no network.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildBoard, farmSteps, type Protocol } from "./lib/model.ts";
import { buildDossier } from "./vendor/makefun-board.ts";

const here = dirname(fileURLToPath(import.meta.url));
const inputPath = process.env.MAKEFUN_INPUT ?? "/input/snapshot.json";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
}

function main(): void {
  const snapshot = JSON.parse(readFileSync(inputPath, "utf8")) as Snapshot;
  const board = buildBoard(snapshot.protocols, snapshot.watchlist, snapshot.as_of);
  const watch = new Set(snapshot.watchlist);
  const rows = board.map((s, i) => ({
    rank: i + 1,
    slug: s.slug,
    name: s.name,
    category: s.category,
    chains: s.chains,
    tvl_usd: s.tvl_usd,
    change_7d: s.change_7d,
    pre_token: s.preToken,
    watchlist: watch.has(s.slug),
    age_years: Math.round(s.ageYears * 100) / 100,
    implied_value_usd: s.implied,
    rationale: s.rationale,
    farm_steps: farmSteps(s),
  }));
  if (rows.length < 100) throw new Error(`board too small: ${rows.length}`);
  for (const slug of snapshot.watchlist) {
    if (!rows.some((r) => r.slug === slug)) throw new Error(`watchlist missing: ${slug}`);
  }
  mkdirSync(outputDir, { recursive: true });
  const payload = {
    model: "radar-3",
    as_of: snapshot.as_of,
    source: snapshot.source,
    protocols_scanned: snapshot.protocols.length,
    watchlist_size: snapshot.watchlist.length,
    rows,
  };
  writeFileSync(join(outputDir, "board.json"), JSON.stringify(payload, null, 1) + "\n");
  writeFileSync(join(outputDir, "data.js"), "window.RADAR = " + JSON.stringify(payload) + ";\n");
  const dashSrc = join(here, "dashboard");
  if (existsSync(dashSrc)) cpSync(dashSrc, join(outputDir, "dashboard"), { recursive: true });
  const shotSrc = join(here, "screenshots");
  const shots = existsSync(shotSrc) ? readdirSync(shotSrc).filter((f) => /\.(png|jpe?g)$/i.test(f)) : [];
  if (shots.length < 3) throw new Error(`need at least 3 screenshots, found ${shots.length}`);
  cpSync(shotSrc, join(outputDir, "screenshots"), { recursive: true });
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 524288 },
    dashboard: { max_files: 400, max_bytes: 4 * 1024 * 1024 },
  });
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  const pre = rows.filter((r) => r.pre_token).length;
  const watchCovered = rows.filter((r) => r.watchlist).length;
  console.log(
    `token-radar: ${rows.length} rows (${pre} pre-token, ${watchCovered} watchlist), ` +
    `top ${rows[0].name} $${rows[0].implied_value_usd}`);
}

main();
