// Token Radar valuation model (radar-3).
// Implied launch value is estimated from snapshot figures only:
// TVL scale, 7-day momentum, protocol age with no token, chain reach,
// category comparables, and whether a token already trades.
export interface Protocol {
  slug: string;
  name: string;
  category: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}
export interface Scored extends Protocol {
  implied: number;
  preToken: boolean;
  ageYears: number;
  momentum: number;
  multiple: number;
  rationale: string;
}
const CATEGORY_MULTIPLE: Record<string, number> = {
  "DEXs": 0.85, "Lending": 0.7, "Yield Aggregator": 0.55, "Liquid Staking": 0.45,
  "Restaking": 0.6, "Bridge": 0.16, "Derivatives": 0.9, "Options": 0.8,
  "Risk Curators": 0.5, "Canonical Bridge": 0.1,
  "Perpetuals": 1.0, "CDP": 0.65, "RWA": 0.75, "Payments": 0.8,
  "Prediction Market": 1.1, "Gaming": 0.6, "NFT Marketplace": 0.5,
  "Launchpad": 0.9, "Privacy": 0.7, "Oracle": 0.65, "Insurance": 0.45,
  "Synthetics": 0.7, "Algo-Stables": 0.35, "Staking Pool": 0.4,
  "Liquid Restaking": 0.55, "Basis Trading": 0.65, "Farm": 0.4,
  "Leveraged Farming": 0.5, "Yield": 0.5, "Services": 0.45,
  "Cross Chain Bridge": 0.5, "DEX Aggregator": 0.6, "NFT Lending": 0.45,
};
export function isPreToken(p: Protocol): boolean {
  return !p.symbol && !p.gecko_id && !(p.mcap_usd && p.mcap_usd > 0);
}
function ageYears(p: Protocol, asOf: string): number {
  if (!p.listed_at) return 1;
  const ms = Date.parse(asOf) - Date.parse(p.listed_at);
  if (!Number.isFinite(ms) || ms < 0) return 0.25;
  return Math.max(0.05, ms / (365.25 * 24 * 3600 * 1000));
}
function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}
export function scoreProtocol(p: Protocol, asOf: string): Scored {
  const preToken = isPreToken(p);
  const age = ageYears(p, asOf);
  const change = typeof p.change_7d === "number" ? p.change_7d : 0;
  const momentum = clamp(1 + change * 1.6, 0.55, 1.9);
  const ageFactor = preToken ? clamp(0.75 + Math.log1p(age) * 0.28, 0.75, 1.45) : 1;
  const chainFactor = clamp(0.92 + Math.min(p.chains.length, 8) * 0.035, 0.92, 1.2);
  const multiple = CATEGORY_MULTIPLE[p.category] ?? 0.55;
  const tokenFactor = preToken ? 1.35 : 0.32;
  const scale = Math.pow(Math.max(p.tvl_usd, 1), 0.92);
  const raw = scale * multiple * momentum * ageFactor * chainFactor * tokenFactor * 2.4;
  const implied = Math.max(1000, Math.round(raw));
  const rationale =
    `${preToken ? "Pre-token" : "Token live"} ${p.category} on ${p.chains.length} chain(s); ` +
    `TVL $${Math.round(p.tvl_usd / 1e6)}M, 7d ${(change * 100).toFixed(1)}%, ` +
    `${age.toFixed(1)}y listed, category multiple ${multiple.toFixed(2)}x.`;
  return { ...p, implied, preToken, ageYears: age, momentum, multiple, rationale };
}
export function farmSteps(s: Scored): string[] {
  const chain = s.chains[0] ?? "its main chain";
  const size = s.tvl_usd >= 500_000_000 ? "$1,000-$5,000" : s.tvl_usd >= 100_000_000 ? "$250-$1,000" : "$50-$250";
  const steps = [
    `Bridge ${size} to ${chain} and keep a small gas buffer aside; budget about $2-$15 in bridge and swap fees and 15 minutes of setup.`,
    `Open ${s.name} and make one real deposit or trade in its core ${s.category} product; a genuine position beats empty wallet clicks for any future snapshot.`,
    `Use the product weekly for at least four weeks, varying amounts and days so the activity looks like a real user rather than a one-day farm.`,
    `Add a second action where available: stake, lend, provide liquidity, or vote, then leave part of the position in place instead of withdrawing everything.`,
    `Follow ${s.name} announcements and complete any official quests or testnet tasks promptly; keep screenshots and transaction hashes in a simple log.`,
    `Review monthly: if TVL falls more than 40% or the team goes silent for 60 days, cut the position and redeploy the capital to a higher-ranked radar name.`,
  ];
  return s.preToken ? steps : steps.slice(0, 4).concat([
    `A token already trades for ${s.name}, so treat this as a live-token position: size by liquidity and exit rules, not by airdrop hope.`,
  ]);
}
export function buildBoard(protocols: Protocol[], watchlist: string[], asOf: string): Scored[] {
  const watch = new Set(watchlist);
  const scored = protocols.map((p) => scoreProtocol(p, asOf));
  const excluded = /^(CEX|Wrapped|Staked|Bridged|Canonical)/i;
  const chosen = scored.filter((s) =>
    !excluded.test(s.category) &&
    (watch.has(s.slug) || (s.preToken && s.tvl_usd >= 8_000_000) ||
      (s.tvl_usd >= 250_000_000 && s.category !== "CEX")));
  chosen.sort((a, b) => b.implied - a.implied || a.slug.localeCompare(b.slug));
  return chosen.slice(0, 320);
}
