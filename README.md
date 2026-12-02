# EMBERGARDEN

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/a826594789/gardening-20261201/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/a826594789/gardening-20261201/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Grow the last garden before the Frost Fair. 21 days, three seasons, one fair —
earn 1,000 gold before it opens, or settle for Green Thumb.

## How to play

- **Till** the soil (key `1`, hoe), **plant** seeds (key `2`), **water** them
  (key `3`, watering can) — crops grow overnight, but only if they were watered.
- **Harvest** ripe crops (key `4`, basket; ripe crops wear a gold outline).
  Regrowing crops (strawberry, tomato, mint) fruit again in a few days.
- **Compost** (key `5`) jumps a growing crop a whole day at once.
- **Sell** everything at the market stall (`S`); the market price moves daily.
- **Orders** on the left pay bonus gold — deliver from your harvest before they expire.
- **Sleep** (`N`) to end the day: crops grow, the season may turn (out-of-season
  crops wither), and the night report tells you exactly what happened and why.
- Rain waters every bed free. Heatwaves punish the thirsty. Crows eat what is
  ripe — click them to shoo them away.
- **Shop** (`B`): seeds, compost, sprinklers (a bed waters itself every morning)
  and scarecrows (crows never visit that bed). The garden slowly starts to run
  itself — that is the whole arc, from hand-watering every plant to a fair-winning farm.

Mouse + keyboard, desktop browser, plays offline from its own files. No network
request, no library. All art is drawn in code and all sounds are synthesized
with WebAudio.

## Screenshots

1. `1-start.jpg` — Spring Day 1, the title over a young garden.
2. `2-play.jpg` — Summer Day 12: beds at every growth stage, the watering can in
   hand, seed and harvest inventories, the season calendar, an order ready to
   deliver, a crow to shoo.
3. `3-rain.jpg` — Autumn Day 19: rain over ripe pumpkins and carrots.
4. `4-fair.jpg` — The Frost Fair: final totals and the Fair Champion tier.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

`?seed=N` fixes the weather, market and crows; `?shot=start|play|rain|end`
stages a screenshot scene deterministically.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` with the vendored make.fun
library (`vendor/makefun-game.ts`, copied unchanged from the kit).

## License

MIT — see `LICENSE`.
