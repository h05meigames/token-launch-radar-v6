# token-launch-radar-v6

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/h05meigames/token-launch-radar-v6/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/h05meigames/token-launch-radar-v6/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Launch Radar v6 — every protocol that records no token, ranked by what its launch would be worth, priced on its trading peers and shrunk by how much those peers can be trusted.

## The model (radar-6)

A launch is priced on its comparables, with one correction v5 missed: a category's median multiple is only as good as its peers. v6 blends each category's median MCap/TVL with the global median by a reliability weight that grows with peer count and shrinks with peer disagreement:

**implied value = TVL × shrunk multiple × momentum × stickiness × timing × diversification**

- **Shrunk multiple** — reliability r = (n ÷ (n + 4)) × (1 ÷ (1 + log-IQR)), where n is the live-peer count and log-IQR the interquartile range of log10(MCap/TVL) among the peers. Risk Curators has exactly one live peer (API3 at 2.97×), so its 12 watchlist protocols price at 0.447× with 8% reliability — the peer's signal is used, not discarded and not trusted. A category with no peers prices at the global median of 0.214×.
- **Dead tokens excluded** — 16 live-token records carry a market cap of zero or less (dead tokens such as Multichain at 0, one at −1). A token with no market price is not a price, so they are left out of the comparables; that moves the global median from v5's 0.169 to 0.214.
- **Momentum** — the 7-day TVL change, clamped to −40%…+80% first, then weighted 0.5. A +80% week scores 1.4×, a −40% week 0.8×.
- **Stickiness** — 1 − 0.15 × min(|weekly change|, 100%) ÷ 100. A violent week in either direction is hot money, not durable TVL: the snapshot's +4,448% week loses the full 15% here, and its momentum is already capped.
- **Launch timing** — a bell over tokenless age peaking near three years (1,095 days): protocols that survived three tokenless years with large TVL carry the most pent-up launch pressure.
- **Diversification** — 0.92 for one chain, 0.97 for two, 1.00 for three, 1.02 for four, 1.04 for five or more.

**Sanity clamp:** the finished implied value is held to 2%–200% of TVL, so no protocol is wildly over- or under-valued against its comparables. When the clamp bites, the row says so (`multiple_clamped`).

The board covers the whole 40-protocol watchlist plus the largest launch candidates below the $50,000,000 floor. A protocol is a launch candidate when its record shows no token and it is not a centralised exchange, a bridge, a liquid-staking or restaking product, or a wrapped, staked or versioned product of a token that already trades. Live-token protocols are never ranked — they are the comparables, shown at their market values.

Each row carries a five-step farm plan, paced by its own estimated launch window (front-load for "Next 3 months", monthly watch for "12+ months"). The board also ranks by **value per $100 farmed** — implied value divided by the plan's capital — for farmers who would rather chase the best return per dollar than the biggest launch.

## What changed vs v5

v5 priced every category at its raw median, or at the global median when the category had fewer than three peers. That threw away the only Risk Curators peer (API3 at 2.97×) and priced the watchlist's 12 Risk Curators — including the two largest TVLs — at the global 0.169×; it also let 16 dead tokens with a zero market cap drag the global median down, and it trusted wild categories (Lending's peers span 0.008×–18.96×) as much as tight ones. v6 replaces the hard threshold with shrinkage: a lone peer moves the estimate a little, a wide-spread category is discounted, dead tokens are excluded, a new stickiness factor haircuts violent weeks, and the timing bell peaks at three years instead of two. The top of the board changes with it: Steakhouse Financial $1,086M, Gauntlet $644M, Veda $255M, USDD $189M, Nonce Capital $153M — against v5's Gauntlet $381M, Steakhouse $326M, USDD $122M, OnRe $105M, Bittensor dTAO $64M.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path to snapshot.json>
```

Node 22, standard library only, no install step. The program writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`. Open `out/dashboard/index.html` in a browser — the page is static and makes no network requests.

## Dashboard

A dark board: rank, protocol, category, chains, TVL, 7d change, implied value, value per $100 farmed, launch window and a farm-plan button per row. Filters for search, category, chain, watchlist-only and five sorts (including value per $100 farmed). A detail view per protocol (`#/p/<slug>`) shows the full value breakdown — each factor as a bar with its own number and the reliability behind the shrunk multiple — the pricing math, and the five farm steps. A comparables table shows every category's median multiple, shrunk multiple and reliability, and the largest live tokens at market value. Shot modes: `?shot=detail` opens the top protocol's detail, `?shot=filtered` filters to the largest category.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0ene8b3q&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) for the [token-radar-01 bounty](https://make.fun/bounty/token-radar-01).</sub>
