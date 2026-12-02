// Nonogram solver entry v4: v1 exact DP propagation + probing + DFS for
// the small puzzles; row-column joint belief propagation (bp.mjs) fixes
// the big grids, then DFS settles the residual. One program answers all
// 10 instances of a set. Reads /input/<id>/puzzle.txt, writes
// /output/<id>/solution.txt for each. Deterministic: every budget is
// counted in work units (line solves, BP sweeps, search nodes, probe
// trials), never by the clock. No randomness, no network.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPuzzle, gridText, Solver, UNKNOWN, FILLED, EMPTY } from './solver.mjs';
import { runBP } from './bp.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Per-puzzle budgets (work-counted). Small puzzles keep v1's proven
// budgets; big puzzles get a BP pipeline plus a BOUNDED residual DFS.
// The DFS budgets are deliberately tight: on a bad residual (wrong BP
// fixes) the DFS must fail fast instead of burning the 60s wall proving
// unsatisfiability. Practice-set successes use far less (work <= 28k,
// trials <= 4.2k, nodes <= 23), so these caps keep ~5-100x headroom.
function budgetsFor(puzzle) {
  const cells = puzzle.width * puzzle.height;
  if (cells <= 900) return { work: 100000, nodes: 10000, trials: 1000000, lineBranchMax: 0, probeDepth: 1000000 };
  if (cells <= 2500) return { work: 300000, nodes: 20000, trials: 1000000, lineBranchMax: 0, probeDepth: 1000000 };
  return { work: 150000, nodes: 3000, trials: 15000, lineBranchMax: 0, probeDepth: 1000000 };
}

const BP_ROUNDS = 6; // fix+propagate rounds per big puzzle
const BP_SWEEPS = 60; // max sweeps per BP run (runBP also stops on convergence)
const BP_DAMP = 0.5;
const BP_FIX = 10; // fix cells with |belief| above this log-odds
const GLOBAL_WORK_LIMIT = 550000; // line solves across the set
const GLOBAL_SWEEP_LIMIT = 900; // BP sweeps across the set
let globalWork = 0;
let globalSweeps = 0;

// Big puzzle: propagate, then BP fix+propagate rounds, then DFS on the
// residual. Returns a grid (partial when unsolved: unknowns become '.').
function solveBig(puzzle, s) {
  const grid = s.grid;
  s.setAllDirty();
  const st = s.propagate(grid, s.rowDirty, s.colDirty);
  if (st !== 'stuck') return grid;
  for (let round = 1; round <= BP_ROUNDS; round++) {
    if (globalSweeps >= GLOBAL_SWEEP_LIMIT) break;
    const b = runBP(puzzle, grid, { maxIter: Math.min(BP_SWEEPS, GLOBAL_SWEEP_LIMIT - globalSweeps), damp: BP_DAMP });
    globalSweeps += b.iters;
    if (b.infeasible) break;
    let nFix = 0;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === UNKNOWN && Math.abs(b.belief[i]) > BP_FIX) {
        grid[i] = b.belief[i] > 0 ? FILLED : EMPTY;
        nFix++;
      }
    }
    s.work = 0;
    s.setAllDirty();
    const st2 = s.propagate(grid, s.rowDirty, s.colDirty);
    globalWork += s.work;
    if (st2 !== 'stuck') return grid;
    if (nFix === 0) break;
  }
  s.nodes = 0;
  s.work = 0;
  s.trials = 0;
  // Clamp the DFS work limit to the remaining global budget so a failing
  // residual can never eat the whole run.
  s.workLimit = Math.max(1000, Math.min(150000, GLOBAL_WORK_LIMIT - globalWork));
  const r = s.dfs(grid, 0);
  globalWork += s.work;
  return r ?? grid;
}

// Puzzles smallest first, so the solvable ones are never starved by the
// global budget.
const ids = readdirSync(I).sort();
const puzzles = ids.map((id) => ({ id, puzzle: readPuzzle(readFileSync(join(I, id, 'puzzle.txt'), 'utf8')) }));
puzzles.sort((a, b) => a.puzzle.width * a.puzzle.height - b.puzzle.width * b.puzzle.height || (a.id < b.id ? -1 : 1));

for (const { id, puzzle } of puzzles) {
  const cells = puzzle.width * puzzle.height;
  let grid;
  if (globalWork >= GLOBAL_WORK_LIMIT) {
    const s = new Solver(puzzle, { work: 3000, nodes: 0, trials: 0 });
    grid = s.solve().grid;
    globalWork += s.work;
  } else if (cells > 2500 && globalSweeps < GLOBAL_SWEEP_LIMIT) {
    const s = new Solver(puzzle, budgetsFor(puzzle));
    grid = solveBig(puzzle, s);
  } else {
    const s = new Solver(puzzle, budgetsFor(puzzle));
    grid = s.solve().grid;
    globalWork += s.work;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), gridText(puzzle, grid));
}
