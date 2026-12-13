# Token Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/FrankolocoLSH/makefun-token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/FrankolocoLSH/makefun-token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01)

Token Radar ranks DeFi protocols by implied token-launch value, separating
pre-token protocols from ones whose token already trades, and ships a
searchable dashboard with a concrete farm plan for every ranked protocol.

## How it works

The model (radar-3) reads only the sealed snapshot: TVL scale, 7-day
momentum, protocol age with no token, chain reach, and a category multiple
drawn from comparable launches. Pre-token protocols get a launch premium;
live-token protocols are discounted because the launch event already passed.
Every watchlist slug is covered, and early pre-token names below the
watchlist floor are ranked alongside them.

## Run it

```sh
mkdir -p out
MAKEFUN_INPUT=/path/to/snapshot.json MAKEFUN_OUTPUT_DIR=out node main.ts
```

Outputs: `out/board.json` (ranked rows with farm steps), `out/data.js`,
`out/dashboard/` (open `index.html` in a browser), `out/screenshots/`, and
`out/dossier.json`. The run is deterministic and offline: two runs on the
same snapshot produce identical bytes.

## Dashboard

Search by name, slug, category or chain; filter to pre-token, watchlist, or
live-token rows; sort by rank, TVL, 7-day growth, or age. Selecting a row
shows the model rationale and a step-by-step farm plan with position sizing,
fees, cadence, and an exit review rule.

Estimates only — not financial advice.

Built for the make.fun token launch radar bounty. Referral code: xsjyf7wq
