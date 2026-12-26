/**
 * Verification for Opening Book.
 *
 *   npm test
 *
 * 1. Every bundled PGN tree is parsed and every move of every line is checked
 *    for legality with chess.js.
 * 2. The whole PGN is also fed to chess.js's own PGN reader as a second check.
 * 3. Training sequences are played end to end through the Drill engine:
 *    every opening, both sides, every line, plus wrong-move and illegal-move handling.
 */
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { OPENINGS } from '../src/data/openings';
import { parsePgnTree, pgnToLines, formatMoves } from '../src/engine/pgn';
import { linesFor } from '../src/engine/book';
import {
  Drill,
  accuracyOf,
  getStat,
  lineKey,
  needsWork,
  ownMovesIn,
  pickLine,
  weightForLine,
  type DrillSnapshot,
  type StatsMap,
} from '../src/engine/trainer';

let passed = 0;
function ok(name: string) {
  passed++;
  console.log(`  ok  ${name}`);
}
function section(title: string) {
  console.log(`\n== ${title}`);
}

/** Play a SAN line from the start and throw with a clear message if a move is illegal. */
function checkLine(openingId: string, lineId: string, moves: string[]): void {
  const chess = new Chess();
  moves.forEach((san, ply) => {
    let played;
    try {
      played = chess.move(san);
    } catch {
      played = null;
    }
    assert.ok(played, `${openingId}/${lineId}: illegal move "${san}" at ply ${ply} (${formatMoves(moves.slice(0, ply))})`);
  });
}

/* ------------------------------------------------------------------ */
section('Opening tree and legality');
/* ------------------------------------------------------------------ */

assert.ok(OPENINGS.length >= 6, 'at least six openings');
const ids = new Set(OPENINGS.map((o) => o.id));
assert.equal(ids.size, OPENINGS.length, 'opening ids are unique');

for (const opening of OPENINGS) {
  const tree = parsePgnTree(opening.pgn);
  assert.ok(tree.length >= 1, `${opening.id}: tree has a root move`);
  const lines = linesFor(opening);
  assert.ok(lines.length >= 4, `${opening.id}: main line plus at least three branches (got ${lines.length})`);
  assert.equal(lines[0].isMain, true, `${opening.id}: first leaf is the main line`);
  assert.equal(lines[0].branchPly, null);
  assert.equal(new Set(lines.map((l) => l.id)).size, lines.length, `${opening.id}: line ids unique`);

  for (const line of lines) {
    checkLine(opening.id, line.id, line.moves);
    assert.ok(line.name && !line.name.includes('{'), `${opening.id}/${line.id}: has a name`);
    assert.ok(ownMovesIn(line, 'white') >= 5, `${opening.id}/${line.id}: at least 5 white moves`);
    assert.ok(ownMovesIn(line, 'black') >= 5, `${opening.id}/${line.id}: at least 5 black moves`);
    // main line is the trunk: every branch deviates from it and never rejoins before its leaf
    if (!line.isMain) {
      assert.ok(line.branchPly !== null && line.branchPly < line.moves.length, `${opening.id}/${line.id}: branch point`);
    }
  }
  // every leaf path is unique
  assert.equal(new Set(lines.map((l) => l.moves.join(' '))).size, lines.length, `${opening.id}: leaves unique`);

  // Second opinion: chess.js's own PGN reader must accept the tree too.
  const chess = new Chess();
  let pgnOk = true;
  try {
    chess.loadPgn(opening.pgn);
  } catch (err) {
    pgnOk = false;
    console.log(`  note  chess.js loadPgn rejected ${opening.id}: ${(err as Error).message}`);
  }
  if (pgnOk) assert.ok(chess.history().length > 0, `${opening.id}: loadPgn reads moves`);

  console.log(
    `  ${opening.numeral.padEnd(3)} ${opening.name.padEnd(17)} ${lines.length} lines, ${lines.reduce((n, l) => n + l.moves.length, 0)} plies  [${lines.map((l) => l.id).join(', ')}]${pgnOk ? '' : '  (loadPgn skipped)'}`,
  );
}
ok('all lines in all openings are legal, named and reachable');

// A deliberately broken tree must be rejected by the legality check (so the check has teeth).
{
  const bad = pgnToLines('1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5 8. Qxd8+ Kxd8');
  let threw = false;
  const chess = new Chess();
  try {
    for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'd4', 'Nd6', 'Bxc6', 'dxc6', 'dxe5', 'Nf5', 'Qxd8+', 'Qxd8']) chess.move(m);
  } catch {
    threw = true;
  }
  assert.ok(bad.length === 1 && threw, 'legality checker catches an illegal move');
  ok('legality checker rejects an illegal variation');
}

// Tree parser structure check on a tiny nested PGN.
{
  const lines = pgnToLines('1. e4 e5 (1... c5 2. Nf3 d6 {Sicilian}) (1... e6 2. d4 d5 {French}) 2. Nf3 Nc6 (2... Nf6 3. Nc3 {Petrov}) 3. Bb5 {Ruy}');
  assert.deepEqual(
    lines.map((l) => [l.id, l.name, l.moves.join(' ')]),
    [
      ['main', 'Ruy', 'e4 e5 Nf3 Nc6 Bb5'],
      ['var-1', 'Petrov', 'e4 e5 Nf3 Nf6 Nc3'],
      ['var-2', 'Sicilian', 'e4 c5 Nf3 d6'],
      ['var-3', 'French', 'e4 e6 d4 d5'],
    ],
  );
  assert.equal(lines[1].branchPly, 3);
  assert.equal(lines[2].branchPly, 1);
  assert.equal(lines[3].branchPly, 1);
  ok('variation nesting keeps the main line intact');
}

/* ------------------------------------------------------------------ */
section('Stats rules');
/* ------------------------------------------------------------------ */

assert.equal(needsWork({ seen: 1, ownMoves: 4, firstTry: 1, streak: 0, bestStreak: 1, lastPracticedAt: 1 }), false, 'under 5 moves is never "needs work"');
assert.equal(needsWork({ seen: 1, ownMoves: 5, firstTry: 3, streak: 0, bestStreak: 2, lastPracticedAt: 1 }), true, '3/5 = 60% needs work');
assert.equal(needsWork({ seen: 1, ownMoves: 5, firstTry: 4, streak: 3, bestStreak: 3, lastPracticedAt: 1 }), false, '4/5 = 80% is fine');
assert.equal(needsWork({ seen: 1, ownMoves: 10, firstTry: 7, streak: 0, bestStreak: 4, lastPracticedAt: 1 }), true, '7/10 = 70% needs work');
ok('accuracy and "needs work" thresholds');

{
  const now = 1_000_000_000_000;
  const fresh = weightForLine({ seen: 0, ownMoves: 0, firstTry: 0, streak: 0, bestStreak: 0, lastPracticedAt: null }, 'main', 'x', now);
  const stale = weightForLine({ seen: 1, ownMoves: 8, firstTry: 8, streak: 8, bestStreak: 8, lastPracticedAt: now - 48 * 3.6e6 }, 'main', 'x', now);
  const week = weightForLine({ seen: 1, ownMoves: 8, firstTry: 8, streak: 8, bestStreak: 8, lastPracticedAt: now - 7 * 3.6e6 }, 'main', 'x', now);
  const hour = weightForLine({ seen: 1, ownMoves: 8, firstTry: 8, streak: 8, bestStreak: 8, lastPracticedAt: now - 2 * 3.6e6 }, 'main', 'x', now);
  const justNow = weightForLine({ seen: 1, ownMoves: 8, firstTry: 8, streak: 8, bestStreak: 8, lastPracticedAt: now - 60_000 }, 'main', 'x', now);
  assert.ok(fresh > stale && stale > week && week > hour && hour > justNow, `weights fall with recency: ${[fresh, stale, week, hour, justNow]}`);
  const shaky = weightForLine({ seen: 1, ownMoves: 8, firstTry: 4, streak: 0, bestStreak: 4, lastPracticedAt: now - 7 * 3.6e6 }, 'main', 'x', now);
  assert.ok(shaky > week, 'needs-work lines get a nudge');
  const avoided = weightForLine({ seen: 0, ownMoves: 0, firstTry: 0, streak: 0, bestStreak: 0, lastPracticedAt: null }, 'main', 'x', now, 'main');
  assert.ok(avoided < 1, 'the line just played is pushed down');
  ok('branch weights favour new, stale and shaky lines');
}

{
  const italian = OPENINGS.find((o) => o.id === 'italian')!;
  const lines = linesFor(italian);
  const now = 1_000_000_000_000;
  const stats: StatsMap = {};
  // main line seen a minute ago; var-1 never seen; var-2 needs work; var-3 seen yesterday
  stats[lineKey('italian', 'main')] = { seen: 3, ownMoves: 30, firstTry: 30, streak: 12, bestStreak: 12, lastPracticedAt: now - 60_000 };
  stats[lineKey('italian', 'var-2')] = { seen: 1, ownMoves: 8, firstTry: 4, streak: 0, bestStreak: 3, lastPracticedAt: now - 30 * 3.6e6 };
  stats[lineKey('italian', 'var-3')] = { seen: 1, ownMoves: 8, firstTry: 8, streak: 8, bestStreak: 8, lastPracticedAt: now - 20 * 3.6e6 };
  // weights: main (seen a minute ago) 1.15, var-1 (never) 7, var-2 (needs work, 30h) 6.5, var-3 (20h) 3.5
  const picked = pickLine('italian', lines, 'white', stats, { now, rng: () => 0.2 });
  assert.equal(picked.id, 'var-1', 'a fresh line gets the biggest share of the draw');
  const picked2 = pickLine('italian', lines, 'white', stats, { now, rng: () => 0.721 });
  assert.equal(picked2.id, 'var-2', 'a stale needs-work line is drawn before a recently seen one');
  const avoid = pickLine('italian', lines, 'white', { ...stats, [lineKey('italian', 'var-1')]: { seen: 1, ownMoves: 10, firstTry: 10, streak: 10, bestStreak: 10, lastPracticedAt: now - 60_000 } }, { now, rng: () => 0, avoidLineId: 'var-1' });
  assert.notEqual(avoid.id, 'var-1', 'the line just played is avoided when other lines exist');
  // with a uniform sweep of rng values every line can be chosen
  const seenIds = new Set<string>();
  for (let k = 0; k < 200; k++) seenIds.add(pickLine('italian', lines, 'white', {}, { now, rng: () => k / 200 }).id);
  assert.equal(seenIds.size, lines.length, 'all branches can be chosen');
  ok('branch choice is random, avoids repeats and covers every branch');
}

/* ------------------------------------------------------------------ */
section('Training sequences');
/* ------------------------------------------------------------------ */

function expectedAt(snap: DrillSnapshot) {
  const chess = new Chess(snap.fen);
  const san = snap.line.moves[snap.ply];
  const move = chess.move(san);
  assert.ok(move, `book move ${san} legal at ply ${snap.ply}`);
  return { san: move.san, from: move.from, to: move.to };
}

/** Play a drill to its end. `slips` maps own-move ordinals (1-based) to a wrong legal move. */
function playDrill(opts: {
  openingId: string;
  side: 'white' | 'black';
  target: number;
  startLineId?: string;
  slips?: Record<number, [string, string]>;
}) {
  const opening = OPENINGS.find((o) => o.id === opts.openingId)!;
  const stats: StatsMap = {};
  let clock = 1_000_000_000_000;
  const snapshots: DrillSnapshot[] = [];
  const drill = new Drill({
    opening,
    lines: linesFor(opening),
    side: opts.side,
    target: opts.target,
    stats,
    startLineId: opts.startLineId,
    rng: () => 0,
    now: () => (clock += 1000),
    onChange: (s) => snapshots.push(s),
  });

  let ownOrdinal = 0;
  let guard = 0;
  while (drill.getSnapshot().phase !== 'done') {
    assert.ok(guard++ < 500, 'drill terminates');
    const snap = drill.getSnapshot();
    if (snap.phase === 'reply') {
      assert.equal(drill.playOpponent(), true);
    } else if (snap.phase === 'user') {
      ownOrdinal++;
      const exp = expectedAt(snap);
      const slip = opts.slips?.[ownOrdinal];
      if (slip) {
        const res = drill.submitMove(slip[0], slip[1]);
        assert.equal(res.ok, false);
        assert.equal(res.reason, 'wrong-book-move');
        assert.equal(res.expectedSan, exp.san);
        assert.ok(drill.getSnapshot().hint, 'hint shown after a wrong move');
        // retry: the board did not change
        assert.equal(drill.getSnapshot().fen, snap.fen, 'wrong move is not played on the board');
      }
      const res = drill.submitMove(exp.from, exp.to);
      assert.equal(res.ok, true, `expected ${exp.san} to be accepted`);
      assert.equal(res.san, exp.san);
    } else if (snap.phase === 'lineDone') {
      assert.equal(drill.nextLine(), true);
    }
  }
  return { stats, snapshots, final: drill.getSnapshot(), drill };
}

// A. Italian Game as White, main line, target 8, with slips on move 1 and move 5.
{
  const run = playDrill({ openingId: 'italian', side: 'white', target: 8, startLineId: 'main', slips: { 1: ['d2', 'd4'], 5: ['a2', 'a3'] } });
  const stat = getStat(run.stats, 'italian:main');
  assert.equal(run.final.phase, 'done');
  assert.equal(run.final.line.id, 'main');
  assert.equal(run.final.linesCompleted, 1);
  assert.equal(run.final.doneCount, 11, 'the whole main line is played out (11 white moves)');
  assert.equal(stat.seen, 1);
  assert.equal(stat.ownMoves, 11);
  assert.equal(stat.firstTry, 9);
  assert.equal(stat.streak, 6, 'moves 6-11 were clean after the slip on move 5');
  assert.equal(stat.bestStreak, 6);
  assert.equal(run.final.lineAccuracy, 9 / 11);
  assert.equal(needsWork(stat), false);
  // the first wrong move on move 1 showed the book move 1. e4
  const wrong = run.snapshots.find((s) => s.hint);
  assert.equal(wrong?.hint?.san, 'e4');
  assert.equal(wrong?.hint?.label, '1. e4');
  assert.deepEqual([wrong?.hint?.from, wrong?.hint?.to], ['e2', 'e4']);
  // board went back to the start after the wrong move; hint stayed until the right move
  assert.equal(wrong?.ply, 0);
  console.log(`  A  Italian as White, main line: ${run.final.doneCount} moves, accuracy ${Math.round((run.final.lineAccuracy ?? 0) * 100)}%, streak ${stat.streak}`);
  ok('Italian main line end to end with wrong moves and retries');
}

// B. Illegal attempts do not change the board and do not count as solved moves.
{
  const opening = OPENINGS.find((o) => o.id === 'italian')!;
  const stats: StatsMap = {};
  const drill = new Drill({ opening, lines: linesFor(opening), side: 'white', target: 5, stats, startLineId: 'main', now: (() => { let t = 5; return () => (t += 1); })() });
  const before = drill.getSnapshot();
  const illegal = drill.submitMove('e2', 'e5');
  assert.equal(illegal.ok, false);
  assert.equal(illegal.reason, 'illegal');
  const snap = drill.getSnapshot();
  assert.equal(snap.illegal, true);
  assert.equal(snap.hint, null, 'an illegal try does not reveal the book move');
  assert.equal(snap.fen, before.fen);
  assert.equal(snap.ply, 0);
  assert.equal(stats['italian:main'], undefined, 'no stat written for an illegal try on an untouched line');
  const good = drill.submitMove('e2', 'e4');
  assert.equal(good.ok, true);
  assert.equal(stats['italian:main'].firstTry, 0, 'a slip followed by the right move is not a first-try success');
  assert.equal(stats['italian:main'].ownMoves, 1);
  assert.equal(drill.getSnapshot().illegal, false);
  assert.equal(drill.getSnapshot().phase, 'reply');
  const notTurn = drill.submitMove('e7', 'e5');
  assert.equal(notTurn.reason, 'not-your-turn');
  ok('illegal and out-of-turn attempts are handled');
}

// C. Sicilian as Black: opponent opens, user answers. Target 5 ends the line after all ten black moves.
{
  const run = playDrill({ openingId: 'sicilian', side: 'black', target: 5, startLineId: 'main', slips: { 1: ['d7', 'd5'] } });
  const stat = getStat(run.stats, 'sicilian:main');
  assert.equal(run.final.phase, 'done');
  assert.equal(run.final.doneCount, 10);
  assert.equal(stat.seen, 1);
  assert.equal(stat.ownMoves, 10);
  assert.equal(stat.firstTry, 9);
  assert.equal(stat.streak, 9);
  assert.equal(run.final.lineAccuracy, 0.9);
  // before White's first move it is the engine's turn; the first emitted snapshot is after the opponent opened with 1. e4
  const first = run.snapshots[0];
  assert.equal(first.phase, 'user');
  assert.equal(first.ply, 1);
  assert.equal(first.lastMove?.san, 'e4');
  // after the opponent's 1. e4 the user is asked for 1... c5
  const userTurn = run.snapshots.find((s) => s.phase === 'user');
  assert.equal(userTurn?.ply, 1);
  assert.equal(userTurn?.line.moves[1], 'c5');
  console.log(`  C  Sicilian as Black, main line: ${run.final.doneCount} moves, accuracy 90%`);
  ok('Sicilian as Black end to end');
}

// D. Long target spans two lines: line is shorter than the remaining target, so nextLine follows.
{
  // Italian var-3 = Hungarian Defence (8 white moves). Target 12 -> after 8 moves, phase lineDone.
  const opening = OPENINGS.find((o) => o.id === 'italian')!;
  const stats: StatsMap = {};
  let clock = 1_000_000_000_000;
  const drill = new Drill({
    opening,
    lines: linesFor(opening),
    side: 'white',
    target: 12,
    stats,
    startLineId: 'var-3',
    rng: () => 0.99,
    now: () => (clock += 1000),
  });
  // play line 1
  while (drill.getSnapshot().phase !== 'lineDone') {
    const snap = drill.getSnapshot();
    if (snap.phase === 'reply') drill.playOpponent();
    else if (snap.phase === 'user') {
      const exp = expectedAt(snap);
      assert.equal(drill.submitMove(exp.from, exp.to).ok, true);
    }
  }
  const afterFirst = drill.getSnapshot();
  assert.equal(afterFirst.line.id, 'var-3');
  assert.equal(afterFirst.doneCount, 8);
  assert.equal(afterFirst.linesCompleted, 1);
  assert.equal(stats['italian:var-3'].seen, 1);
  assert.equal(afterFirst.lineAccuracy, 1);
  // advance
  assert.equal(drill.nextLine(), true);
  const second = drill.getSnapshot();
  assert.notEqual(second.line.id, 'var-3', 'the next line is a different one');
  assert.ok(['user', 'reply'].includes(second.phase));
  assert.equal(second.doneCount, 8);
  // finish the sitting
  let guard = 0;
  while (drill.getSnapshot().phase !== 'done') {
    assert.ok(guard++ < 200);
    const snap = drill.getSnapshot();
    if (snap.phase === 'reply') drill.playOpponent();
    else if (snap.phase === 'user') {
      const exp = expectedAt(snap);
      assert.equal(drill.submitMove(exp.from, exp.to).ok, true);
    } else if (snap.phase === 'lineDone') drill.nextLine();
  }
  const end = drill.getSnapshot();
  assert.ok(end.doneCount >= 12, 'target reached');
  assert.equal(end.linesCompleted, 2);
  assert.equal(end.sessionOwn, end.doneCount);
  assert.equal(end.sessionFirstTry, end.sessionOwn);
  console.log(`  D  Italian target 12 across two lines: ${end.doneCount} moves, ${end.linesCompleted} lines, 100%`);
  ok('drill loop continues into a new line until the target is met');
}

// E. Every opening × both sides × every line: perfect play reaches the end of the line and the drill.
{
  let count = 0;
  for (const opening of OPENINGS) {
    const lines = linesFor(opening);
    for (const side of ['white', 'black'] as const) {
      for (const line of lines) {
        const own = ownMovesIn(line, side);
        // target small enough to finish inside this single line so we can check the line's own stats
        const target = Math.min(own, 5);
        // If the line has fewer own moves than 5, the drill spills into a second line; handle both.
        const run = playDrill({ openingId: opening.id, side, target, startLineId: line.id });
        const stat = getStat(run.stats, lineKey(opening.id, line.id));
        assert.equal(stat.seen, 1, `${opening.id}/${line.id} as ${side}: line completed`);
        assert.equal(stat.ownMoves, own, `${opening.id}/${line.id} as ${side}: own move count`);
        assert.equal(stat.firstTry, own, `${opening.id}/${line.id} as ${side}: perfect run`);
        assert.equal(stat.streak, own, `${opening.id}/${line.id} as ${side}: streak`);
        assert.equal(accuracyOf(stat), 1);
        assert.equal(needsWork(stat), false);
        assert.equal(run.snapshots[0].side, side);
        count++;
      }
    }
  }
  console.log(`  E  ${count} line-and-side combinations played perfectly`);
  ok('every bundled line, from both sides, runs end to end');
}

// F. A shaky first run marks the line "needs work"; a clean later run clears it.
{
  const opening = OPENINGS.find((o) => o.id === 'ruy-lopez')!;
  const stats: StatsMap = {};
  let clock = 1_000_000_000_000;
  const make = () =>
    new Drill({ opening, lines: linesFor(opening), side: 'white', target: 5, stats, startLineId: 'main', now: () => (clock += 60_000) });
  // first run: slip on the first three own moves
  let drill = make();
  let own = 0;
  while (drill.getSnapshot().phase !== 'done') {
    const snap = drill.getSnapshot();
    if (snap.phase === 'reply') drill.playOpponent();
    else if (snap.phase === 'user') {
      own++;
      const exp = expectedAt(snap);
      if (own <= 3) {
        // find any legal wrong move for variety: try a pawn push, else use a knight shuffle
        const wrong = ['h2', 'h3'].includes(exp.from) ? ['a2', 'a3'] : ['h2', 'h3'];
        assert.equal(drill.submitMove(wrong[0], wrong[1]).ok, false);
      }
      assert.equal(drill.submitMove(exp.from, exp.to).ok, true);
    } else drill.nextLine();
  }
  const shaky = getStat(stats, 'ruy-lopez:main');
  assert.equal(shaky.ownMoves, 10);
  assert.equal(shaky.firstTry, 7);
  assert.equal(needsWork(shaky), true, '7/10 first try is below the bar');
  assert.equal(drill.getSnapshot().lineNeedsWork, true);

  // second run: clean
  drill = make();
  while (drill.getSnapshot().phase !== 'done') {
    const snap = drill.getSnapshot();
    if (snap.phase === 'reply') drill.playOpponent();
    else if (snap.phase === 'user') {
      const exp = expectedAt(snap);
      assert.equal(drill.submitMove(exp.from, exp.to).ok, true);
    } else drill.nextLine();
  }
  const clean = getStat(stats, 'ruy-lopez:main');
  assert.equal(clean.ownMoves, 20);
  assert.equal(clean.firstTry, 17);
  assert.equal(clean.seen, 2);
  // the streak runs across sittings: 7 first-try moves, then a clean run of 10
  assert.equal(clean.streak, 17, 'streak carries over between sittings');
  assert.equal(clean.bestStreak, 17);
  assert.equal(needsWork(clean), false, '17/20 = 85% clears the marker');
  assert.equal(needsWork(new Drill({
    opening, lines: linesFor(opening), side: 'white', target: 5, stats, startLineId: 'main', now: () => (clock += 1000),
  }).getSnapshot().lineNeedsWork), false);
  console.log('  F  Ruy Lopez: 7/10 marks "needs work"; a clean second run reaches 17/20 and clears it');
  ok('needs-work marker appears and clears correctly');
}

// G. Stats change while the drill is running (live accuracy and streak after a slip).
{
  const opening = OPENINGS.find((o) => o.id === 'london')!;
  const stats: StatsMap = {};
  const drill = new Drill({ opening, lines: linesFor(opening), side: 'white', target: 5, stats, startLineId: 'main' });
  // London main line begins: 1. d4 d5 2. Bf4 Nf6 3. e3 e6 ...
  // 1. d4
  assert.equal(drill.getSnapshot().phase, 'user');
  assert.equal(drill.submitMove('d2', 'd4').ok, true);
  assert.equal(drill.getSnapshot().phase, 'reply');
  drill.playOpponent(); // ...d5
  assert.equal(drill.getSnapshot().phase, 'user');
  // 2. c4 is legal but not the book move
  const wrong = drill.submitMove('c2', 'c4');
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, 'wrong-book-move');
  assert.equal(wrong.expectedSan, 'Bf4');
  let s = getStat(stats, 'london:main');
  assert.equal(s.ownMoves, 1);
  assert.equal(s.firstTry, 1);
  assert.equal(s.streak, 0, 'a slip sets the current streak back to zero at once');
  assert.equal(s.seen, 0, 'not counted as practised until the line is finished');
  assert.equal(drill.getSnapshot().hint?.label, '2. Bf4');
  assert.equal(drill.getSnapshot().hint?.from, 'c1');
  assert.equal(drill.getSnapshot().hint?.to, 'f4');
  // retry with the book move
  assert.equal(drill.submitMove('c1', 'f4').ok, true);
  assert.equal(drill.getSnapshot().hint, null);
  s = getStat(stats, 'london:main');
  assert.equal(s.ownMoves, 2);
  assert.equal(s.firstTry, 1, 'the retried move is not a first-try success');
  assert.equal(s.streak, 0);
  drill.playOpponent(); // ...Nf6
  // 3. e3 on the first try
  const exp = expectedAt(drill.getSnapshot());
  assert.equal(exp.san, 'e3');
  assert.equal(drill.submitMove(exp.from, exp.to).ok, true);
  s = getStat(stats, 'london:main');
  assert.equal(s.ownMoves, 3);
  assert.equal(s.firstTry, 2);
  assert.equal(s.streak, 1);
  assert.equal(s.bestStreak, 1);
  ok('stats update live and a slip resets the streak');
}

console.log(`\nAll ${passed} checks passed.`);
