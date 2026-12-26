import { useState } from 'react';
import { OPENINGS } from '../data/openings';
import { linesFor } from '../engine/book';
import { getStat, lineKey, needsWork, type StatsMap } from '../engine/trainer';
import { Fleuron, KnightOrnament } from './Ornaments';

export function Library({
  stats,
  onOpen,
  onReset,
}: {
  stats: StatsMap;
  onOpen: (openingId: string) => void;
  onReset: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  const rows = OPENINGS.map((o) => {
    const lines = linesFor(o);
    const seen = lines.filter((l) => getStat(stats, lineKey(o.id, l.id)).seen > 0).length;
    const shaky = lines.filter((l) => needsWork(getStat(stats, lineKey(o.id, l.id)))).length;
    const tried = lines.filter((l) => {
      const s = getStat(stats, lineKey(o.id, l.id));
      return s.seen > 0 || s.ownMoves > 0;
    }).length;
    return { opening: o, count: lines.length, seen, shaky, tried };
  });
  const totalLines = rows.reduce((n, r) => n + r.count, 0);
  const totalSeen = rows.reduce((n, r) => n + r.seen, 0);
  const totalShaky = rows.reduce((n, r) => n + r.shaky, 0);

  return (
    <div className="page page--library">
      <header className="masthead">
        <div className="masthead__rule">
          <span>Vol. I</span>
          <span>Kept for Hrishaan · Apex, N.C.</span>
        </div>
        <div className="masthead__title">
          <KnightOrnament className="masthead__knight masthead__knight--left" />
          <h1>Opening Book</h1>
          <KnightOrnament className="masthead__knight masthead__knight--right" />
        </div>
        <p className="masthead__tagline">A chess opening trainer, set down in six chapters</p>
        <Fleuron />
      </header>

      {totalSeen > 0 || totalShaky > 0 ? (
        <p className="library-summary">
          You have finished <strong>{totalSeen}</strong> of {totalLines} lines.
          {totalShaky > 0 && (
            <>
              {' '}
              <span className="ink-red">{totalShaky} marked “needs work”.</span>
            </>
          )}
        </p>
      ) : (
        <p className="library-summary library-summary--quiet">
          Pick a chapter. The book plays one side; you play the other.
        </p>
      )}

      <nav className="toc" aria-label="Table of contents">
        {rows.map(({ opening: o, count, seen, shaky }) => (
          <button key={o.id} type="button" className="toc-item" onClick={() => onOpen(o.id)}>
            <span className="toc-num">{o.numeral}.</span>
            <span className="toc-main">
              <span className="toc-name">{o.name}</span>
              <span className="toc-sub">{o.sub}</span>
            </span>
            <span className="toc-meta">
              <span className="toc-count">{count} lines</span>
              <span className="toc-progress">
                {seen > 0
                  ? `${seen} finished${shaky > 0 ? ` · ${shaky} shaky` : ''}`
                  : 'not yet opened'}
              </span>
            </span>
          </button>
        ))}
      </nav>

      <footer className="colophon">
        <Fleuron small />
        <p>Your place in the book is kept in this browser only. No account. No internet needed after the first visit.</p>
        <p className="fine">
          Set in EB Garamond, IM Fell English and Caveat. Pieces after Cburnett (lichess).
        </p>
        {confirming ? (
          <p className="reset-confirm">
            Erase all progress?{' '}
            <button
              type="button"
              className="text-btn text-btn--danger"
              onClick={() => {
                onReset();
                setConfirming(false);
              }}
            >
              Yes, erase it
            </button>{' '}
            <button type="button" className="text-btn" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </p>
        ) : (
          <button
            type="button"
            className="text-btn"
            onClick={() => setConfirming(true)}
            disabled={totalSeen === 0 && totalShaky === 0}
          >
            Erase my progress
          </button>
        )}
      </footer>
    </div>
  );
}
