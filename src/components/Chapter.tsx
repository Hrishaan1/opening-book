import { Fragment, useState } from 'react';
import type { Opening, Side } from '../data/openings';
import { linesFor } from '../engine/book';
import type { BookLine } from '../engine/pgn';
import {
  accuracyOf,
  getStat,
  isUserPly,
  lineKey,
  needsWork,
  type LineStat,
  type StatsMap,
} from '../engine/trainer';
import { ChapterTabs } from './ChapterTabs';
import { KingMark, PenArrow } from './Ornaments';

const TARGETS = [5, 8, 12];

export function Chapter({
  opening,
  stats,
  onBack,
  onSelectChapter,
  onBegin,
}: {
  opening: Opening;
  stats: StatsMap;
  onBack: () => void;
  onSelectChapter: (openingId: string) => void;
  onBegin: (side: Side, target: number) => void;
}) {
  const [side, setSide] = useState<Side>(opening.side);
  const [target, setTarget] = useState(8);
  const lines = linesFor(opening);

  return (
    <div className="page page--chapter">
      <button type="button" className="back-link" onClick={onBack}>
        <span aria-hidden="true">←</span> Contents
      </button>

      <ChapterTabs currentId={opening.id} onSelect={onSelectChapter} />

      <header className="chapter-head">
        <p className="kicker">Chapter {opening.numeral}</p>
        <h2>{opening.name}</h2>
        <p className="chapter-sub">{opening.sub}</p>
        <p className="chapter-meta">
          ECO {opening.eco} <span aria-hidden="true">·</span> Written for {opening.side === 'white' ? 'White' : 'Black'}{' '}
          <span aria-hidden="true">·</span> Either side may be drilled
        </p>
      </header>

      <div className="chapter-intro">
        <p className="lede">{opening.blurb}</p>
        <aside className="margin-note" aria-label="Margin note">
          <PenArrow className="margin-note__arrow" />
          <span className="hand">{opening.margin}</span>
        </aside>
      </div>

      <section className="setup" aria-label="Drill settings">
        <div className="setup-row">
          <span className="setup-label">Play as</span>
          <div className="segmented" role="group" aria-label="Choose your side">
            {(['white', 'black'] as const).map((s) => (
              <button
                key={s}
                type="button"
                className={`seg${side === s ? ' seg--on' : ''}`}
                aria-pressed={side === s}
                onClick={() => setSide(s)}
              >
                <KingMark side={s} />
                {s === 'white' ? 'White' : 'Black'}
                {opening.side === s && <em>for {s === 'white' ? 'White' : 'Black'}</em>}
              </button>
            ))}
          </div>
        </div>
        <div className="setup-row">
          <span className="setup-label">Moves this sitting</span>
          <div className="segmented segmented--nums" role="group" aria-label="Choose how many moves to play">
            {TARGETS.map((n) => (
              <button
                key={n}
                type="button"
                className={`seg${target === n ? ' seg--on' : ''}`}
                aria-pressed={target === n}
                onClick={() => setTarget(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="btn btn--primary btn--wide" onClick={() => onBegin(side, target)}>
          Begin the drill <span aria-hidden="true">→</span>
        </button>
        <p className="setup-hint">
          You play the {side} moves. The book plays the {side === 'white' ? 'black' : 'white'} moves.
        </p>
      </section>

      <section className="line-list" aria-label="Lines in this chapter">
        <h3 className="smallcaps section-title">
          The lines in this chapter <span className="rule-fill" />
        </h3>
        {lines.map((line) => (
          <LineCard key={line.id} line={line} side={side} stat={getStat(stats, lineKey(opening.id, line.id))} />
        ))}
        <p className="line-footnote">Bold moves are the ones you will play on the board as {side}.</p>
      </section>
    </div>
  );
}

function LineCard({
  line,
  side,
  stat,
}: {
  line: BookLine;
  side: Side;
  stat: LineStat;
}) {
  const accuracy = accuracyOf(stat);
  const shaky = needsWork(stat);
  const fresh = stat.ownMoves === 0 && stat.seen === 0;
  const good = !shaky && stat.seen > 0 && accuracy !== null && accuracy >= 0.9;

  return (
    <article className={`line-card${shaky ? ' line-card--shaky' : ''}`} data-line={line.id}>
      <div className="line-card__head">
        <h4>
          <span className={`line-tag${line.isMain ? '' : ' line-tag--branch'}`}>{line.isMain ? 'Main line' : 'Branch'}</span>
          <span>{line.name}</span>
        </h4>
        {shaky ? (
          <span className="stamp">Needs work</span>
        ) : good ? (
          <span className="stamp stamp--good">In good standing</span>
        ) : null}
      </div>

      <p className="line-moves">
        {line.moves.map((san, i) => {
          const own = isUserPly(i, side);
          return (
            <Fragment key={i}>
              <span className={`mv${own ? ' mv--own' : ''}`}>
                {i % 2 === 0 ? `${i / 2 + 1}. ` : ''}
                {san}
              </span>{' '}
            </Fragment>
          );
        })}
      </p>

      <dl className="line-stats">
        <div>
          <dt>Practised</dt>
          <dd>{fresh ? '—' : `${stat.seen}×`}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>{accuracy === null ? '—' : `${Math.round(accuracy * 100)}%`}</dd>
        </div>
        <div>
          <dt>Streak</dt>
          <dd>{stat.ownMoves === 0 ? '—' : stat.streak}</dd>
        </div>
      </dl>
      {fresh && <p className="line-fresh">Fresh page — not tried yet.</p>}
    </article>
  );
}
