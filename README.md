# Cat Crime Scene: Wordless Comedy

[![make.fun · u-luna-dev-cat-crime-scene-wordless-comedy-f642adae](https://make.fun/badge/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae.svg)](https://make.fun/bounty/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-cat-crime-scene-wordless-comedy-f642adae)
[![rank](https://make.fun/badge/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae/Ktktkte/catcrime-20261223/rank.svg)](https://make.fun/bounty/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-cat-crime-scene-wordless-comedy-f642adae)
[![reward](https://make.fun/badge/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae/Ktktkte/catcrime-20261223/reward.svg)](https://make.fun/bounty/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-cat-crime-scene-wordless-comedy-f642adae)

A proud orange tabby sits beside the overturned flowerpot it definitely
did not knock over — chin lifted, eyes half-closed, one paw still resting
on the evidence, a single leaf stuck to its head, and a trail of soil
paw-prints leading straight to its clean paws. No caption, no lettering,
no speech bubbles: the joke is entirely visual.

The illustration is drawn entirely by code: `main.ts` is a dependency-free
Node program with a small supersampling rasterizer (filled polygons and
ellipses, thick round-capped strokes, bezier curves) that renders the
scene at 2048×2048 and downsamples it to a 1024×1024 PNG.

## Run

```sh
MAKEFUN_OUTPUT_DIR=/output node main.ts
```

This writes `entry.png` (1024×1024) into the output directory. No
dependencies, no network access — Node builtins only.
