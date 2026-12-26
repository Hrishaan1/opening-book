/** Small printed ornaments: the knight device, a fleuron rule and a pen-drawn arrow. */

export function KnightOrnament({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 45 45" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
        <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-2 2.5-3c1 0 1 3 1 3" />
      </g>
      <g fill="var(--paper)" stroke="var(--paper)" strokeWidth="0.8">
        <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.43-9.75a.5 1.5 30 1 1-.86-.5.5 1.5 30 1 1 .86.5" />
      </g>
      <path
        fill="var(--paper)"
        opacity="0.32"
        d="m24.55 10.4-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34s-5.79-6.64-9.19-7.16z"
      />
    </svg>
  );
}

export function Fleuron({ small = false }: { small?: boolean }) {
  return (
    <div className={`fleuron${small ? ' fleuron--small' : ''}`} aria-hidden="true">
      <span className="fleuron__line" />
      <span className="fleuron__mark">
        <i />
        <i />
        <i />
      </span>
      <span className="fleuron__line" />
    </div>
  );
}

export function PenArrow({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 30" aria-hidden="true" focusable="false">
      <path d="M37 5C26 3 12 8 5 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 12l1 10 10-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A tiny engraved king used in the "Play as" buttons. */
export function KingMark({ side }: { side: 'white' | 'black' }) {
  return <img className="king-mark" src={`/pieces/${side === 'white' ? 'wK' : 'bK'}.svg`} alt="" draggable={false} />;
}
