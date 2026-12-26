import { OPENINGS, type Opening } from '../data/openings';
import { pgnToLines, type BookLine } from './pgn';

const cache = new Map<string, BookLine[]>();

/** The lines (root-to-leaf paths) of an opening's PGN tree. */
export function linesFor(opening: Opening): BookLine[] {
  let lines = cache.get(opening.id);
  if (!lines) {
    lines = pgnToLines(opening.pgn);
    cache.set(opening.id, lines);
  }
  return lines;
}

export function linesForId(openingId: string): BookLine[] {
  const opening = OPENINGS.find((o) => o.id === openingId);
  if (!opening) return [];
  return linesFor(opening);
}

export type { BookLine };
