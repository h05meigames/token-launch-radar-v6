// Token Launch Radar v6 — the shrinkage model.
//
// A launch is priced on its comparables, but v5 trusted every category
// median at face value and threw a category away entirely when it had
// fewer than three live peers. That mis-priced the board's biggest names:
// Risk Curators — 12 of the 40 watchlist protocols, including the two
// largest TVLs — have exactly one live-token peer (API3, trading at
// 2.97x its TVL), so v5 priced all twelve at the global median instead.
// v6 replaces the hard threshold with a shrinkage estimate: the
// category's multiple is a credibility-weighted blend of its own median
// and the global median, where the weight grows with the number of
// peers and shrinks with how widely those peers disagree.
//
//   implied = TVL x shrunkMultiple x momentum x stickiness x timing x diversification
//
//   shrunkMultiple  r x categoryMedian + (1 - r) x globalMedian, where
//                   r = (n / (n + 4)) x (1 / (1 + logDispersion)).
//                   n is the peer count, logDispersion the interquartile
//                   range of log10(MCap/TVL) among the peers (the global
//                   value when n < 4, so a lone peer is never trusted
//                   far). A category with no peers at all scores r = 0
//                   and is priced at the global median, honestly.
//   momentum        the week's TVL change, clamped to [-40%, +80%] first
//                   and weighted 0.5: a +80% week scores 1.4x, a -40%
//                   week 0.8x, a flat week 1.0x.
//   stickiness      1 - 0.15 x min(|change|, 100%) / 100: a violent week
//                   in either direction is hot money, not durable TVL.
//                   The snapshot's +4,448% week scores 0.85 here, and
//                   momentum is already capped, so it cannot buy the top.
//   timing          a bell over tokenless age peaking near three years
//                   (1,095 days): protocols that survived three tokenless
//                   years with large TVL carry the most pent-up launch
//                   pressure; very young ones have not earned a launch,
//                   very old ones have likely had their window.
//   diversification 0.92 for one chain, 0.97 for two, 1.00 for three,
//                   1.02 for four, 1.04 for five or more: a launch spread
//                   across chains is worth more than one on a single chain.
//
// Two data-cleaning fixes over v5. First, the comparables exclude the
// 16 live-token protocols whose market cap is zero or negative (dead
// tokens such as Multichain at 0, one record at -1): a token with no
// market price is not a price. That moves the global median from
// v5's 0.169 to 0.214. Second, the finished implied value is held to
// 2%..200% of TVL and the clamp is recorded on the row instead of hidden.
//
// The board ranks the 40-protocol watchlist plus the launch candidates
// below the $50M floor that pass the house's own exclusion rule: the
// record shows no token, and the protocol is not a CEX, a bridge, a
// liquid-staking/restaking or wrapped/staked/versioned product.
// Live-token protocols are never ranked; they are the comparables,
// shown at their market values.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  shrink_prior_n: number;
  momentum_weight: number;
  momentum_floor: number;
  momentum_cap: number;
  stickiness_weight: number;
  stickiness_cap_pct: number;
  timing_peak_days: number;
  timing_spread_days: number;
  timing_floor: number;
  timing_range: number;
  unknown_age_days: number;
  diversification_single: number;
  diversification_two: number;
  diversification_three: number;
  diversification_four: number;
  diversification_five_plus: number;
  multiple_floor: number;
  multiple_cap: number;
}

export const MODEL: ModelConstants = {
  shrink_prior_n: 4,
  momentum_weight: 0.5,
  momentum_floor: -40,
  momentum_cap: 80,
  stickiness_weight: 0.15,
  stickiness_cap_pct: 100,
  timing_peak_days: 1095,
  timing_spread_days: 700,
  timing_floor: 0.7,
  timing_range: 0.3,
  unknown_age_days: 365,
  diversification_single: 0.92,
  diversification_two: 0.97,
  diversification_three: 1.0,
  diversification_four: 1.02,
  diversification_five_plus: 1.04,
  multiple_floor: 0.02,
  multiple_cap: 2.0,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-6';

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  launch_window: string;
  model: {
    shrunk_multiple: number;
    category_multiple: number;
    category_comps: number;
    reliability: number;
    log_dispersion: number;
    growth_pct: number;
    momentum_multiplier: number;
    stickiness_multiplier: number;
    timing_multiplier: number;
    diversification_multiplier: number;
    multiple_clamped: boolean;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  launch_window: string;
  shrunk_multiple: number;
  category_multiple: number;
  category_comps: number;
  reliability: number;
  momentum_multiplier: number;
  stickiness_multiplier: number;
  timing_multiplier: number;
  diversification_multiplier: number;
  multiple_clamped: boolean;
  roi_per_100_usd: number;
  farm_steps: string[];
  watchlist: boolean;
}

/** One live-token comparable: the market's own value, never a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl: number | null;
}

/** One category's comparables: how much the market trusts this category's price. */
export interface CategoryMultiple {
  category: string;
  comps: number;
  median_multiple: number;
  shrunk_multiple: number;
  reliability: number;
  log_dispersion: number;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  global_multiple: number;
  global_log_dispersion: number;
  dead_tokens_excluded: number;
  multiples: CategoryMultiple[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list; the list is copied, never sorted in place. */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * One quartile cut of a sorted list, exclusive method (the position
 * j*(n+1)/4, interpolated): the same cut the calibration used, so the
 * dashboard's dispersion numbers are the ones the model priced on.
 */
function quartileCut(sorted: number[], j: number): number {
  const n = sorted.length;
  const pos = (j * (n + 1)) / 4; // 1-based position
  const lo = Math.floor(pos) - 1;
  const frac = pos - Math.floor(pos);
  if (lo < 0) return sorted[0]!;
  if (lo >= n - 1) return sorted[n - 1]!;
  return sorted[lo]! + frac * (sorted[lo + 1]! - sorted[lo]!);
}

/** The interquartile range of a list of at least four values, else null. */
export function interquartileRange(values: number[]): number | null {
  if (values.length < 4) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return quartileCut(sorted, 3) - quartileCut(sorted, 1);
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word wrapped, staked or staking anywhere in the name. */
const WRAPPED_OR_STAKED = /\b(wrapped|staked|staking)\b/i;
/** A name that begins with an exchange's name. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;
/** Categories that are a product of a token that already trades, never a launch. */
const EXCLUDED_CATEGORIES = new Set([
  'CEX',
  'Bridge',
  'Canonical Bridge',
  'Cross Chain Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
]);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token and not an excluded product. */
export function isLaunchCandidate(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !EXCLUDED_CATEGORIES.has(p.category ?? '') &&
    !VERSIONED.test(p.name) &&
    !WRAPPED_OR_STAKED.test(p.name) &&
    !EXCHANGE_PREFIX.test(p.name)
  );
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/**
 * A live-token protocol the market actually prices: a positive market
 * cap on positive TVL. Tokens with a zero or negative market cap are
 * dead (Multichain at 0, one record at -1) and carry no price signal,
 * so they are counted out here and reported as dead_tokens_excluded.
 */
export function livePriced(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
}

/** How many live-token records carry no price at all. */
export function deadTokenCount(snapshot: Snapshot): number {
  return snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd <= 0).length;
}

/**
 * The comparables table: every category's median MCap/TVL, shrunk
 * toward the global median by how few peers it has and how widely
 * they disagree. The shrinkage weight is
 *   r = (n / (n + prior)) x (1 / (1 + logDispersion)),
 * with logDispersion the interquartile range of log10(MCap/TVL) among
 * the peers — log scale, because the ratios span four orders of
 * magnitude and a linear spread would drown every category at once.
 * A category with fewer than four peers borrows the global dispersion,
 * so a lone peer (Risk Curators: one peer at 2.97x) moves the estimate
 * a little, never a lot; a category with no peers scores r = 0 and is
 * priced at the global median, honestly.
 */
export interface Comparables {
  byCategory: Map<string, { comps: number; median: number; shrunk: number; reliability: number; dispersion: number }>;
  global: number;
  globalDispersion: number;
}

export function categoryMultiples(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): Comparables {
  const live = livePriced(snapshot);
  const ratios = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const global = median(ratios);
  const globalDispersion = interquartileRange(ratios.map((r) => Math.log10(r))) ?? 0;
  const byCategory = new Map<string, { comps: number; median: number; shrunk: number; reliability: number; dispersion: number }>();
  const groups = new Map<string, number[]>();
  for (const p of live) {
    const key = p.category ?? 'Uncategorized';
    const list = groups.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    groups.set(key, list);
  }
  for (const [key, values] of groups) {
    const catMedian = median(values);
    const n = values.length;
    const dispersion =
      interquartileRange(values.map((r) => Math.log10(r))) ?? globalDispersion;
    const reliability = (n / (n + model.shrink_prior_n)) * (1 / (1 + dispersion));
    byCategory.set(key, {
      comps: n,
      median: catMedian,
      shrunk: reliability * catMedian + (1 - reliability) * global,
      reliability,
      dispersion,
    });
  }
  return { byCategory, global, globalDispersion };
}

/** The five factors and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  multiples: Comparables,
  model: ModelConstants = MODEL,
): {
  implied: number;
  shrunkMultiple: number;
  categoryMultiple: number;
  categoryComps: number;
  reliability: number;
  logDispersion: number;
  growthPct: number;
  momentumMult: number;
  stickinessMult: number;
  timingMult: number;
  diversificationMult: number;
  clamped: boolean;
  age: number | null;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const key = protocol.category ?? 'Uncategorized';
  const entry = multiples.byCategory.get(key);
  const categoryMultiple = entry !== undefined ? entry.median : multiples.global;
  const categoryComps = entry !== undefined ? entry.comps : 0;
  const reliability = entry !== undefined ? entry.reliability : 0;
  const logDispersion = entry !== undefined ? entry.dispersion : multiples.globalDispersion;
  const shrunkMultiple = entry !== undefined ? entry.shrunk : multiples.global;

  // Momentum: the week's change, clamped first so one wild week cannot
  // dominate, then weighted. +80% week -> 1.4x, -40% week -> 0.8x, flat -> 1.0x.
  const growthPct = clamp(
    finite(protocol.change_7d, 0),
    model.momentum_floor,
    model.momentum_cap,
  );
  const momentumMult = 1 + (growthPct / 100) * model.momentum_weight;

  // Stickiness: a violent week in either direction is hot money, not
  // durable TVL. A +/-100% week or worse loses the full 15%.
  const stickinessMult =
    1 -
    model.stickiness_weight *
      (Math.min(Math.abs(finite(protocol.change_7d, 0)), model.stickiness_cap_pct) /
        model.stickiness_cap_pct);

  // Launch timing: a bell over tokenless age, peaking near three years.
  const ageForModel = age ?? model.unknown_age_days;
  const z = (ageForModel - model.timing_peak_days) / model.timing_spread_days;
  const timingMult = model.timing_floor + model.timing_range * Math.exp(-(z * z));

  // Diversification: a launch spread across chains is worth more than
  // one on a single chain.
  const chainCount = Math.max(1, Math.min(protocol.chains.length, 5));
  const diversificationMult =
    chainCount === 1
      ? model.diversification_single
      : chainCount === 2
        ? model.diversification_two
        : chainCount === 3
          ? model.diversification_three
          : chainCount === 4
            ? model.diversification_four
            : model.diversification_five_plus;

  const rawMultiple =
    shrunkMultiple * momentumMult * stickinessMult * timingMult * diversificationMult;
  const clampedMultiple = clamp(rawMultiple, model.multiple_floor, model.multiple_cap);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * clampedMultiple));
  return {
    implied,
    shrunkMultiple,
    categoryMultiple,
    categoryComps,
    reliability,
    logDispersion,
    growthPct,
    momentumMult,
    stickinessMult,
    timingMult,
    diversificationMult,
    clamped: clampedMultiple !== rawMultiple,
    age,
  };
}

/** The estimated launch window from tokenless age and inflow direction. */
export function launchWindow(age: number | null, inflowUsd: number): string {
  if (age === null) return '6–12 months';
  if (age >= 365 && age <= 1095 && inflowUsd > 0) return 'Next 3 months';
  if (age > 1095 && age <= 1460) return '3–6 months';
  if (age < 365) return '6–12 months';
  return '12+ months';
}

/** The week's dollar flow: TVL times the clamped weekly change. */
export function weeklyFlow(protocol: SnapshotProtocol, model: ModelConstants = MODEL): number {
  const pct = clamp(
    finite(protocol.change_7d, 0),
    model.momentum_floor,
    model.momentum_cap,
  );
  return Math.round((protocol.tvl_usd * pct) / 100);
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const multiples = categoryMultiples(snapshot, model);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names, even one the snapshot no
  // longer carries (it cannot, but coverage is the gate's row and is never
  // gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: launch candidates below the watchlist floor, by TVL.
  // Never a replacement for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isLaunchCandidate(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, multiples, model);
    return { p, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const window = launchWindow(s.v.age, weeklyFlow(s.p, model));
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      age_days: s.v.age,
      implied_value_usd: s.v.implied,
      launch_window: window,
      model: {
        shrunk_multiple: round4(s.v.shrunkMultiple),
        category_multiple: round4(s.v.categoryMultiple),
        category_comps: s.v.categoryComps,
        reliability: round4(s.v.reliability),
        log_dispersion: round4(s.v.logDispersion),
        growth_pct: round4(s.v.growthPct),
        momentum_multiplier: round4(s.v.momentumMult),
        stickiness_multiplier: round4(s.v.stickinessMult),
        timing_multiplier: round4(s.v.timingMult),
        diversification_multiplier: round4(s.v.diversificationMult),
        multiple_clamped: s.v.clamped,
        age_days: s.v.age,
      },
      farm_steps: farmSteps(s.p, s.v.age, window).map(stepText),
    };
  });
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
export function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** How often to act, from the estimated launch window: sooner means front-load. */
function cadenceFor(window: string): string {
  if (window === 'Next 3 months') return 'twice a week';
  if (window === '3–6 months') return 'once a week';
  if (window === '6–12 months') return 'every two weeks';
  return 'once a month';
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral'))
    return `Lend $${capital} of USDC into ${name} on ${chain} and leave the loan open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('farm'))
    return `Add $${capital} of liquidity to ${name}'s main pool on ${chain} and leave the position open.`;
  if (c.includes('bridge')) return `Move $${capital} of USDC to ${chain} through ${name} and put the bridged funds to work in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis'))
    return `Post $${capital} of USDC as margin on ${name} and open one small hedged trade.`;
  if (c.includes('prediction')) return `Fund $${capital} and take one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk'))
    return `Deposit $${capital} into a ${name} vault on ${chain} and hold the vault shares.`;
  if (c.includes('stable')) return `Mint or hold $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and leave the position open.`;
}

/**
 * A protocol's farm plan: five steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, TVL,
 * age, launch window), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, window: string): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const cadence = cadenceFor(window);
  const action = actionFor(p, capital, chain);
  return [
    {
      text: `Open a fresh wallet that holds only the funds you plan to farm, and store its seed phrase offline where nobody else can reach it.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Do one qualifying action ${cadence} — a deposit, a borrow, a swap or a vote — while the launch window is ${window}.`,
      cost: 'about $2 of gas each time',
      time: '10 minutes each time',
    },
    {
      text: `Keep the position open for at least ${hold} days, so the activity shows up in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link that page itself publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
  ];
}

/** How many live-token protocols the comparables view carries, by market cap. */
export const LIVE_ROWS = 24;

/** The live-token protocols, by market cap, for the dashboard's comparables view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_tvl: p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** A board row's compact form for data.js. */
export function radarRow(row: BoardRow, snapshot: Snapshot): RadarRow {
  const capital = capitalFor({
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    gecko_id: row.gecko_id,
    symbol: row.symbol,
  });
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    launch_window: row.launch_window,
    shrunk_multiple: row.model.shrunk_multiple,
    category_multiple: row.model.category_multiple,
    category_comps: row.model.category_comps,
    reliability: row.model.reliability,
    momentum_multiplier: row.model.momentum_multiplier,
    stickiness_multiplier: row.model.stickiness_multiplier,
    timing_multiplier: row.model.timing_multiplier,
    diversification_multiplier: row.model.diversification_multiplier,
    multiple_clamped: row.model.multiple_clamped,
    roi_per_100_usd: Math.round((row.implied_value_usd * 100) / capital),
    farm_steps: row.farm_steps,
    watchlist: false, // buildRadar marks the watchlist rows below
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const multiples = categoryMultiples(snapshot, model);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radarRows = board.map((r) => radarRow(r, snapshot));
  const wl = new Set(snapshot.watchlist);
  for (const r of radarRows) r.watchlist = wl.has(r.slug);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    global_multiple: round4(multiples.global),
    global_log_dispersion: round4(multiples.globalDispersion),
    dead_tokens_excluded: deadTokenCount(snapshot),
    multiples: [...multiples.byCategory.entries()]
      .map(([category, v]) => ({
        category,
        comps: v.comps,
        median_multiple: round4(v.median),
        shrunk_multiple: round4(v.shrunk),
        reliability: round4(v.reliability),
        log_dispersion: round4(v.dispersion),
      }))
      .sort((a, b) => b.comps - a.comps || (a.category < b.category ? -1 : 1)),
    rows: radarRows,
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
