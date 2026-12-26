import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import type { Opening, Side } from '../data/openings';
import { linesFor } from '../engine/book';
import {
  Drill,
  isUserPly,
  toMoveNumber,
  type DrillSnapshot,
  type StatsMap,
} from '../engine/trainer';
import { Board } from './Board';
import { PenArrow } from './Ornaments';

function pct(n: number | null): string {
  return n === null ? '—' : `${Math.round(n * 100)}%`;
}

export function DrillView({
  opening,
  side,
  target,
  statsRef,
  onStatsChange,
  onExit,
  onRestart,
}: {
  opening: Opening;
  side: Side;
  target: number;
  statsRef: MutableRefObject<StatsMap>;
  onStatsChange: () => void;
  onExit: () => void;
  onRestart: () => void;
}) {
  const lines = useMemo(() => linesFor(opening), [opening]);

  const [drill] = useState(
    () =>
      new Drill({
        opening,
        lines,
        side,
        target,
        stats: statsRef.current,
        onChange: (s) => {
          onStatsChange();
          setSnap(s);
        },
      }),
  );
  const [snap, setSnap] = useState<DrillSnapshot>(() => drill.getSnapshot());
  const [selected, setSelected] = useState<Square | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const turnRef = useRef<HTMLDivElement>(null);

  const userColor: 'w' | 'b' = side === 'white' ? 'w' : 'b';
  const chess = useMemo(() => new Chess(snap.fen), [snap.fen]);

  /* Let the book answer after a short pause. */
  useEffect(() => {
    if (snap.phase !== 'reply') return;
    const t = window.setTimeout(() => {
      drill.playOpponent();
    }, 620);
    return () => window.clearTimeout(t);
  }, [snap.phase, snap.ply, snap.line.id, drill]);

  /* Clear any selection when the position or the line changes. */
  useEffect(() => {
    setSelected(null);
  }, [snap.ply, snap.phase, snap.line.id]);

  /* Bring the end-of-line card into view. */
  useEffect(() => {
    if ((snap.phase === 'lineDone' || snap.phase === 'done') && turnRef.current) {
      turnRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [snap.phase, snap.linesCompleted]);

  const targets = useMemo<Square[]>(() => {
    if (!selected) return [];
    try {
      return (chess.moves({ square: selected, verbose: true }) as Move[])
        .filter((m) => m.color === userColor)
        .map((m) => m.to as Square);
    } catch {
      return [];
    }
  }, [chess, selected, userColor]);

  function pieceAt(sq: Square) {
    try {
      return chess.get(sq);
    } catch {
      return undefined;
    }
  }

  function handleSquare(sq: Square) {
    if (snap.phase !== 'user') return;
    const piece = pieceAt(sq);

    if (selected) {
      if (sq === selected) {
        setSelected(null);
        return;
      }
      if (targets.includes(sq)) {
        const from = selected;
        setSelected(null);
        const res = drill.submitMove(from, sq);
        if (!res.ok && res.reason !== 'not-your-turn') setShakeKey((k) => k + 1);
        return;
      }
      if (piece && piece.color === userColor) {
        setSelected(sq);
        return;
      }
      setSelected(null);
      return;
    }

    if (piece && piece.color === userColor) setSelected(sq);
  }

  const progress = Math.min(snap.doneCount, snap.target);
  const sessionPct = snap.sessionOwn > 0 ? snap.sessionFirstTry / snap.sessionOwn : null;
  const lastSan = snap.lastMove?.san ?? '';
  const lastLabel = snap.lastMove && snap.ply > 0 ? toMoveNumber(lastSan, snap.ply - 1) : lastSan;

  const rows: [number, number][] = [];
  for (let i = 0; i < snap.line.moves.length; i += 2) rows.push([i, i + 1]);

  return (
    <div className="page page--drill">
      <div className="drill-top">
        <button type="button" className="back-link" onClick={onExit}>
          <span aria-hidden="true">←</span> Chapter {opening.numeral}
        </button>
        <div className="drill-count" role="status" aria-label={`${progress} of ${snap.target} moves done`}>
          <span className="smallcaps">This sitting</span> {progress} of {snap.target} moves
        </div>
      </div>

      <div className="pips" aria-hidden="true">
        {Array.from({ length: snap.target }, (_, i) => (
          <span key={i} className={`pip${i < snap.doneCount ? ' pip--filled' : ''}`} />
        ))}
      </div>

      <div className="drill-grid">
        <section className="board-col">
          <div className="board-caption">
            <span className="side-chip">
              <img src={`/pieces/${userColor}K.svg`} alt="" draggable={false} />
              Playing {side === 'white' ? 'White' : 'Black'}
            </span>
            <span className="line-chip">{snap.line.name}</span>
          </div>

          <Board
            fen={snap.fen}
            orientation={side}
            selectable={snap.phase === 'user' ? side : null}
            selected={selected}
            targets={targets}
            lastMove={snap.lastMove}
            hint={snap.hint}
            shakeKey={shakeKey}
            onSquareClick={handleSquare}
          />

          {snap.phase !== 'lineDone' && snap.phase !== 'done' && (
            <div
              className={`prompt${
                snap.hint || snap.illegal ? ' prompt--bad' : snap.phase === 'reply' ? ' prompt--reply' : ' prompt--turn'
              }`}
              aria-live="polite"
            >
              {snap.hint ? (
                <p>
                  <strong>Not the book move.</strong> The book plays{' '}
                  <span className="san">{snap.hint.label}</span>. Try again.
                </p>
              ) : snap.phase === 'user' && snap.illegal ? (
                <p>
                  <strong>That move is not legal.</strong> Try again.
                </p>
              ) : snap.phase === 'user' ? (
                <p>
                  <span className="pen">Your move.</span> Find the book move.
                </p>
              ) : (
                <p>
                  You played <strong>{lastLabel}</strong>. The book is thinking…
                </p>
              )}
            </div>
          )}

          {snap.phase === 'lineDone' && (
            <div className="turn-card" ref={turnRef} role="status">
              <div className="turn-card__top">
                <span className="smallcaps">Page turned</span>
                <span className="turn-card__acc">{pct(snap.lineAccuracy)}</span>
              </div>
              <h3>{snap.line.name}</h3>
              <p>
                {snap.lineNeedsWork
                  ? 'Marked in the margin: needs work. It will come round again soon.'
                  : snap.lineAccuracy === 1
                    ? 'A clean passage. No slips.'
                    : 'Done. One or two slips — worth a second reading later.'}
              </p>
              <div className="turn-card__actions">
                <button type="button" className="btn btn--primary" onClick={() => drill.nextLine()}>
                  Next line <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          )}

          {snap.phase === 'done' && (
            <div className="turn-card turn-card--done" ref={turnRef} role="status">
              <p className="smallcaps">Sitting complete</p>
              <h3>
                {snap.doneCount} moves <span aria-hidden="true">·</span> {pct(sessionPct)} on the first try
              </h3>
              <p>
                {snap.linesCompleted} {snap.linesCompleted === 1 ? 'line' : 'lines'} practised. Your place in the book
                is kept.
              </p>
              <div className="turn-card__actions">
                <button type="button" className="btn btn--primary" onClick={onRestart}>
                  Read it again
                </button>
                <button type="button" className="btn btn--ghost" onClick={onExit}>
                  Back to chapter
                </button>
              </div>
            </div>
          )}
        </section>

        <aside className="drill-side">
          <div className="notation-card">
            <h3 className="smallcaps">Score sheet</h3>
            <div className="notation" aria-label="Moves played so far">
              {rows.map(([w, b]) => (
                <div className="notation-row" key={w}>
                  <span className="notation-no">{w / 2 + 1}.</span>
                  {[w, b].map((i) => {
                    if (i >= snap.line.moves.length) {
                      return <span key={i} className="notation-cell notation-cell--blank" />;
                    }
                    const played = i < snap.ply;
                    const isCurrent = i === snap.ply && snap.phase === 'user';
                    const mine = isUserPly(i, side);
                    const cls = [
                      'notation-cell',
                      played ? 'notation-cell--played' : '',
                      played && mine ? 'notation-cell--mine' : '',
                      isCurrent ? 'notation-cell--current' : '',
                      !played && !isCurrent ? 'notation-cell--future' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <span key={i} className={cls}>
                        {played ? snap.line.moves[i] : isCurrent ? '\u00A0' : '· · ·'}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <aside className="margin-note margin-note--drill" aria-label="Margin note">
            <PenArrow className="margin-note__arrow" />
            <span className="hand">{opening.margin}</span>
          </aside>
        </aside>
      </div>
    </div>
  );
}
