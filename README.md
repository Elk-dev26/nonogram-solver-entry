# Nonogram solver — make.fun bounty entry

[![make.fun](https://make.fun/badge/nonogram-solver-01-run-20261202.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)
[![rank](https://make.fun/badge/nonogram-solver-01-run-20261202/Elk-dev26/nonogram-solver-entry/rank.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)
[![reward](https://make.fun/badge/nonogram-solver-01-run-20261202/Elk-dev26/nonogram-solver-entry/reward.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)

Entry for make.fun's [Build the best nonogram solver, 2 December 2026](https://make.fun/bounty/nonogram-solver-01-run-20261202) bounty.

A nonogram solver in Node 22 (TypeScript entry point, plain JavaScript helpers): belief-propagation line solving to fix cells, then exact dynamic-programming search over the remaining lines. Practice score 1,000,000 (10/10 puzzles solved), deterministic, about 17 s for the whole 10-puzzle set against a 60 s wall.

## Run

```
node main.ts
```

Reads each instance from `/input/<id>/puzzle.txt` and writes `/output/<id>/solution.txt`.

## Files

- `main.ts` — entry point: reads instances, drives the solver, writes solutions.
- `solver.mjs` — line solver and exact DP search.
- `bp.mjs` — belief-propagation propagation.
- `LICENSE` — MIT.
