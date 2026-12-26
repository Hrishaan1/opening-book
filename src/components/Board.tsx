import { Chess, type Square } from 'chess.js';
import type { Side } from '../data/openings';

export interface BoardProps {
  fen: string;
  /** Side at the bottom of the board. */
  orientation: Side;
  /** Side that may move now, or null when the board is locked. */
  selectable: Side | null;
  selected: Square | null;
  targets: Square[];
  lastMove: { from: string; to: string } | null;
  hint: { from: string; to: string } | null;
  shakeKey: number;
  onSquareClick: (square: Square) => void;
}

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export function Board({
  fen,
  orientation,
  selectable,
  selected,
  targets,
  lastMove,
  hint,
  shakeKey,
  onSquareClick,
}: BoardProps) {
  const chess = new Chess(fen);
  const grid = chess.board();
  const rowOrder = orientation === 'white' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const colOrder = orientation === 'white' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const playable = selectable !== null;
  const targetSet = new Set(targets);

  return (
    <div className="board-frame">
      <div className={`board${shakeKey > 0 ? ' board--shake' : ''}`} key={shakeKey} role="grid" aria-label="Chess board">
        {rowOrder.map((r, displayRow) =>
          colOrder.map((c, displayCol) => {
            const cell = grid[r][c];
            const square = (cell?.square ?? `${'abcdefgh'[c]}${8 - r}`) as Square;
            const isLight = (r + c) % 2 === 0;
            const isLast = !!lastMove && (lastMove.from === square || lastMove.to === square);
            const isSelected = selected === square;
            const isHint = !!hint && (hint.from === square || hint.to === square) && !isSelected;
            const isTarget = targetSet.has(square);
            const isCapture = isTarget && !!cell;
            const movedHere = !!lastMove && lastMove.to === square;

            const classes = ['sq', isLight ? 'sq--light' : 'sq--dark'];
            if (playable) classes.push('sq--playable');
            if (isLast) classes.push('sq--last');
            if (isSelected) classes.push('sq--selected');
            if (isHint) classes.push('sq--hint');
            if (isTarget) classes.push(isCapture ? 'sq--capture' : 'sq--target');

            const label = cell
              ? `${square}, ${cell.color === 'w' ? 'white' : 'black'} ${PIECE_NAMES[cell.type]}`
              : `${square}, empty`;

            return (
              <button
                key={square}
                type="button"
                role="gridcell"
                className={classes.join(' ')}
                data-square={square}
                aria-label={label}
                onClick={() => onSquareClick(square)}
              >
                {displayRow === 7 && <span className="coord coord--file">{square[0]}</span>}
                {displayCol === 0 && <span className="coord coord--rank">{square[1]}</span>}
                {cell && (
                  <img
                    key={`${square}:${cell.color}${cell.type}:${movedHere ? lastMove?.to : 'still'}`}
                    className={`piece piece--${cell.color}${movedHere ? ' piece--moved' : ''}`}
                    src={`/pieces/${cell.color}${cell.type.toUpperCase()}.svg`}
                    alt=""
                    draggable={false}
                  />
                )}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
