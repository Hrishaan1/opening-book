import { Chess, type Square } from 'chess.js';
import type { Opening, Side } from '../data/openings';
import type { BookLine } from './pgn';

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

export interface LineStat {
  /** Times the line was completed. */
  seen: number;
  /** Own moves solved (one per move that was played). */
  ownMoves: number;
  /** Own moves solved on the first attempt. */
  firstTry: number;
  /** Current run of first-try moves. Any mistake sets it back to 0. */
  streak: number;
  bestStreak: number;
  lastPracticedAt: number | null;
}

export type StatsMap = Record<string, LineStat>;

export const NEEDS_WORK_ACCURACY = 0.75;
export const NEEDS_WORK_MIN_MOVES = 5;

export function emptyStat(): LineStat {
  return { seen: 0, ownMoves: 0, firstTry: 0, streak: 0, bestStreak: 0, lastPracticedAt: null };
}

export function lineKey(openingId: string, lineId: string): string {
  return `${openingId}:${lineId}`;
}

export function getStat(stats: StatsMap, key: string): LineStat {
  return stats[key] ?? emptyStat();
}

export function accuracyOf(stat: LineStat): number | null {
  return stat.ownMoves > 0 ? stat.firstTry / stat.ownMoves : null;
}

export function needsWork(stat: LineStat): boolean {
  if (stat.ownMoves < NEEDS_WORK_MIN_MOVES) return false;
  return stat.firstTry / stat.ownMoves < NEEDS_WORK_ACCURACY;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function isUserPly(ply: number, side: Side): boolean {
  return side === 'white' ? ply % 2 === 0 : ply % 2 === 1;
}

export function ownMovesIn(line: BookLine, side: Side): number {
  let n = 0;
  for (let i = 0; i < line.moves.length; i++) if (isUserPly(i, side)) n++;
  return n;
}

export function toMoveNumber(san: string, ply: number): string {
  const n = Math.floor(ply / 2) + 1;
  return ply % 2 === 0 ? `${n}. ${san}` : `${n}... ${san}`;
}

/* ------------------------------------------------------------------ */
/* Choosing the next line                                              */
/* ------------------------------------------------------------------ */

/**
 * New lines and stale lines get more weight. Recently seen lines get less.
 * Lines marked "needs work" get a gentle nudge. The line just played is
 * strongly avoided, unless it is the only line.
 */
export function weightForLine(
  stat: LineStat,
  lineId: string,
  openingId: string,
  now: number,
  avoidLineId?: string,
): number {
  let w = 1;
  if (stat.lastPracticedAt == null) {
    w += 6;
  } else {
    const hours = (now - stat.lastPracticedAt) / 3_600_000;
    if (hours >= 24) w += 4;
    else if (hours >= 6) w += 2.5;
    else if (hours >= 1) w += 1;
    else w += 0.15;
  }
  if (needsWork(stat)) w += 1.5;
  if (avoidLineId && lineId === avoidLineId) w *= 0.05;
  void openingId;
  return w;
}

export interface PickOptions {
  now: number;
  rng?: () => number;
  avoidLineId?: string;
}

export function pickLine(
  openingId: string,
  lines: BookLine[],
  side: Side,
  stats: StatsMap,
  opts: PickOptions,
): BookLine {
  const rng = opts.rng ?? Math.random;
  const pool = lines.filter((l) => ownMovesIn(l, side) > 0);
  if (pool.length === 0) throw new Error('No trainable lines for this side');
  const weights = pool.map((l) =>
    weightForLine(getStat(stats, lineKey(openingId, l.id)), l.id, openingId, opts.now, opts.avoidLineId),
  );
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/* ------------------------------------------------------------------ */
/* The drill                                                           */
/* ------------------------------------------------------------------ */

export type Phase = 'user' | 'reply' | 'lineDone' | 'done';

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  color: 'w' | 'b';
}

export interface Hint {
  san: string;
  from: string;
  to: string;
  /** "5. d4" or "5... Nf6" */
  label: string;
}

export interface DrillSnapshot {
  openingId: string;
  side: Side;
  target: number;
  phase: Phase;
  line: BookLine;
  lineKey: string;
  /** Index of the next move to be played in the line. */
  ply: number;
  fen: string;
  /** Own moves completed in this sitting (may pass the target when a line is longer). */
  doneCount: number;
  linesCompleted: number;
  sessionOwn: number;
  sessionFirstTry: number;
  hint: Hint | null;
  illegal: boolean;
  lastMove: MoveRecord | null;
  /** Accuracy on the line that just ended (only set at lineDone / done). */
  lineAccuracy: number | null;
  lineNeedsWork: boolean;
}

export interface SubmitResult {
  ok: boolean;
  reason?: 'wrong-book-move' | 'illegal' | 'not-your-turn';
  san?: string;
  expectedSan?: string;
}

export interface DrillOptions {
  opening: Opening;
  lines: BookLine[];
  side: Side;
  target: number;
  /** Mutable stats map owned by the caller. The drill writes to it directly. */
  stats: StatsMap;
  rng?: () => number;
  now?: () => number;
  onChange?: (snap: DrillSnapshot) => void;
  /** Force the first line (used by tests). */
  startLineId?: string;
  avoidLineId?: string;
}

export class Drill {
  private readonly lines: BookLine[];
  private readonly openingId: string;
  private readonly side: Side;
  private readonly target: number;
  private readonly stats: StatsMap;
  private readonly rng: () => number;
  private readonly nowFn: () => number;
  private readonly onChange?: (snap: DrillSnapshot) => void;

  private line!: BookLine;
  private key!: string;
  private chess!: Chess;
  private ply = 0;
  private phase: Phase = 'user';
  private doneCount = 0;
  private linesCompleted = 0;
  private sessionOwn = 0;
  private sessionFirstTry = 0;
  private hint: Hint | null = null;
  private illegal = false;
  private lastMove: MoveRecord | null = null;
  private wrongAttempts = 0;
  private lineOwn = 0;
  private lineFirst = 0;
  private lineAccuracy: number | null = null;
  private lineNeedsWork = false;
  private avoidedLineId: string | undefined;

  constructor(opts: DrillOptions) {
    this.openingId = opts.opening.id;
    this.lines = opts.lines;
    this.side = opts.side;
    this.target = opts.target;
    this.stats = opts.stats;
    this.rng = opts.rng ?? Math.random;
    this.nowFn = opts.now ?? Date.now;
    this.onChange = opts.onChange;
    this.avoidedLineId = opts.avoidLineId;

    const first = opts.startLineId
      ? this.lines.find((l) => l.id === opts.startLineId) ?? this.chooseLine()
      : this.chooseLine();
    this.beginLine(first);
  }

  /* ---------------------------- public API --------------------------- */

  getSnapshot(): DrillSnapshot {
    return {
      openingId: this.openingId,
      side: this.side,
      target: this.target,
      phase: this.phase,
      line: this.line,
      lineKey: this.key,
      ply: this.ply,
      fen: this.chess.fen(),
      doneCount: this.doneCount,
      linesCompleted: this.linesCompleted,
      sessionOwn: this.sessionOwn,
      sessionFirstTry: this.sessionFirstTry,
      hint: this.hint,
      illegal: this.illegal,
      lastMove: this.lastMove,
      lineAccuracy: this.lineAccuracy,
      lineNeedsWork: this.lineNeedsWork,
    };
  }

  /** The opponent plays the book move. Only valid in the 'reply' phase. */
  playOpponent(): boolean {
    if (this.phase !== 'reply') return false;
    const move = this.applyBookMove();
    this.ply++;
    this.lastMove = { san: move.san, from: move.from, to: move.to, color: move.color };
    this.illegal = false;
    this.hint = null;

    if (this.ply >= this.line.moves.length) {
      this.finishLine();
    } else {
      this.phase = isUserPly(this.ply, this.side) ? 'user' : 'reply';
    }
    this.emit();
    return true;
  }

  /** Try a move for the user's side. Legality is checked with chess.js. */
  submitMove(from: string, to: string, promotion?: string): SubmitResult {
    if (this.phase !== 'user') return { ok: false, reason: 'not-your-turn' };

    const expected = this.peekBookMove();
    const userColor = this.side === 'white' ? 'w' : 'b';
    const probe = new Chess(this.chess.fen());
    let piece;
    try {
      piece = probe.get(from as Square);
    } catch {
      piece = undefined;
    }
    if (!piece || piece.color !== userColor) return { ok: false, reason: 'illegal' };

    let played;
    try {
      played = probe.move({ from, to, promotion: promotion ?? expected.promotion ?? 'q' });
    } catch {
      played = null;
    }

    // Not a legal chess move at all. Count it as a slip, but do not reveal the answer.
    if (!played) {
      this.registerMistake();
      this.illegal = true;
      this.hint = null;
      this.emit();
      return { ok: false, reason: 'illegal' };
    }

    const same =
      played.from === expected.from &&
      played.to === expected.to &&
      (played.promotion ?? '') === (expected.promotion ?? '');

    // A legal move, but not the book move. Show the book move and let him retry.
    if (!same) {
      this.registerMistake();
      this.illegal = false;
      this.hint = {
        san: expected.san,
        from: expected.from,
        to: expected.to,
        label: toMoveNumber(expected.san, this.ply),
      };
      this.emit();
      return { ok: false, reason: 'wrong-book-move', san: played.san, expectedSan: expected.san };
    }

    // Correct. Commit it.
    this.chess.move({ from: expected.from, to: expected.to, promotion: expected.promotion });
    const clean = this.wrongAttempts === 0;
    const stat = this.ensureStat();
    stat.ownMoves++;
    stat.lastPracticedAt = this.nowFn();
    if (clean) {
      stat.firstTry++;
      stat.streak++;
      stat.bestStreak = Math.max(stat.bestStreak, stat.streak);
      this.sessionFirstTry++;
      this.lineFirst++;
    } else {
      stat.streak = 0;
    }
    this.lineOwn++;
    this.sessionOwn++;
    this.doneCount++;
    this.ply++;
    this.lastMove = { san: expected.san, from: expected.from, to: expected.to, color: expected.color };
    this.hint = null;
    this.illegal = false;
    this.wrongAttempts = 0;

    if (this.ply >= this.line.moves.length) {
      this.finishLine();
    } else {
      this.phase = isUserPly(this.ply, this.side) ? 'user' : 'reply';
    }
    this.emit();
    return { ok: true, san: expected.san };
  }

  /** Move on to the next line after a line is finished. */
  nextLine(): boolean {
    if (this.phase !== 'lineDone') return false;
    this.avoidedLineId = this.line.id;
    this.beginLine(this.chooseLine());
    this.emit();
    return true;
  }

  /* ---------------------------- internals ---------------------------- */

  private chooseLine(): BookLine {
    return pickLine(this.openingId, this.lines, this.side, this.stats, {
      now: this.nowFn(),
      rng: this.rng,
      avoidLineId: this.avoidedLineId,
    });
  }

  private beginLine(line: BookLine): void {
    this.line = line;
    this.key = lineKey(this.openingId, line.id);
    this.chess = new Chess();
    this.ply = 0;
    this.hint = null;
    this.illegal = false;
    this.lastMove = null;
    this.wrongAttempts = 0;
    this.lineOwn = 0;
    this.lineFirst = 0;
    this.lineAccuracy = null;
    this.lineNeedsWork = false;
    this.phase = isUserPly(0, this.side) ? 'user' : 'reply';
  }

  private peekBookMove() {
    const probe = new Chess(this.chess.fen());
    const san = this.line.moves[this.ply];
    const move = probe.move(san);
    if (!move) throw new Error(`Illegal book move "${san}" at ply ${this.ply} in line ${this.key}`);
    return move;
  }

  private applyBookMove() {
    const probe = new Chess(this.chess.fen());
    const san = this.line.moves[this.ply];
    const move = probe.move(san);
    if (!move) throw new Error(`Illegal book move "${san}" at ply ${this.ply} in line ${this.key}`);
    this.chess = probe;
    return move;
  }

  private registerMistake(): void {
    this.wrongAttempts++;
    const stat = this.stats[this.key];
    if (stat) stat.streak = 0;
  }

  private ensureStat(): LineStat {
    if (!this.stats[this.key]) this.stats[this.key] = emptyStat();
    return this.stats[this.key];
  }

  private finishLine(): void {
    const stat = this.ensureStat();
    stat.seen++;
    stat.lastPracticedAt = this.nowFn();
    this.linesCompleted++;
    this.lineAccuracy = this.lineOwn > 0 ? this.lineFirst / this.lineOwn : null;
    this.lineNeedsWork = needsWork(stat);
    this.phase = this.doneCount >= this.target ? 'done' : 'lineDone';
  }

  private emit(): void {
    if (this.onChange) this.onChange(this.getSnapshot());
  }
}
