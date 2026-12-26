import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import { findOpening, type Side } from './data/openings';
import { clearStats, loadStats, saveStats } from './engine/storage';
import type { StatsMap } from './engine/trainer';
import { Chapter } from './components/Chapter';
import { DrillView } from './components/DrillView';
import { Library } from './components/Library';

type View =
  | { name: 'library' }
  | { name: 'chapter'; openingId: string }
  | { name: 'drill'; openingId: string; side: Side; target: number; run: number };

export default function App() {
  const statsRef = useRef<StatsMap | null>(null);
  if (statsRef.current === null) statsRef.current = loadStats();
  const [stats, setStats] = useState<StatsMap>(statsRef.current);
  const [view, setView] = useState<View>({ name: 'library' });

  const go = useCallback((next: View) => {
    setView(next);
    window.scrollTo(0, 0);
  }, []);

  const syncStats = useCallback(() => {
    if (!statsRef.current) return;
    saveStats(statsRef.current);
    setStats({ ...statsRef.current });
  }, []);

  const resetStats = useCallback(() => {
    statsRef.current = {};
    clearStats();
    setStats({});
  }, []);

  if (view.name === 'library') {
    return (
      <main className="app">
        <Library stats={stats} onOpen={(openingId) => go({ name: 'chapter', openingId })} onReset={resetStats} />
      </main>
    );
  }

  const opening = findOpening(view.openingId);
  if (!opening) {
    return (
      <main className="app">
        <Library stats={stats} onOpen={(openingId) => go({ name: 'chapter', openingId })} onReset={resetStats} />
      </main>
    );
  }

  if (view.name === 'chapter') {
    return (
      <main className="app">
        <Chapter
          key={opening.id}
          opening={opening}
          stats={stats}
          onBack={() => go({ name: 'library' })}
          onSelectChapter={(openingId) => go({ name: 'chapter', openingId })}
          onBegin={(side, target) => go({ name: 'drill', openingId: opening.id, side, target, run: 0 })}
        />
      </main>
    );
  }

  return (
    <main className="app">
      <DrillView
        key={`${opening.id}:${view.side}:${view.target}:${view.run}`}
        opening={opening}
        side={view.side}
        target={view.target}
        statsRef={statsRef as MutableRefObject<StatsMap>}
        onStatsChange={syncStats}
        onExit={() => go({ name: 'chapter', openingId: opening.id })}
        onRestart={() => go({ ...view, run: view.run + 1 })}
      />
    </main>
  );
}
