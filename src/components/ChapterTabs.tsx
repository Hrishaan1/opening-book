import { useEffect, useRef } from 'react';
import { OPENINGS } from '../data/openings';

export function ChapterTabs({
  currentId,
  onSelect,
}: {
  currentId?: string;
  onSelect: (openingId: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const active = ref.current?.querySelector<HTMLButtonElement>('.tab--active');
    active?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [currentId]);

  return (
    <div className="tabs" role="tablist" aria-label="Chapters" ref={ref}>
      {OPENINGS.map((o) => {
        const active = o.id === currentId;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`tab${active ? ' tab--active' : ''}`}
            onClick={() => onSelect(o.id)}
          >
            <span className="tab__num">{o.numeral}.</span>
            {o.short}
          </button>
        );
      })}
    </div>
  );
}
