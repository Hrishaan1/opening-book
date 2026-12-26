/**
 * A small PGN-tree reader.
 *
 * It understands just enough PGN for this book: SAN moves, move numbers,
 * {comments} and (recursive variations). Each root-to-leaf path becomes one
 * trainable line. The nearest {comment} on the path names the line.
 */

export interface RawNode {
  move: string;
  note?: string;
  children: RawNode[];
}

export interface BookLine {
  /** "main" for the main line, "var-1", "var-2", ... for the branches. */
  id: string;
  /** Line name, taken from the PGN comment at the end of the branch. */
  name: string;
  /** SAN moves from the starting position. */
  moves: string[];
  isMain: boolean;
  /** Ply index (0-based) where this line leaves the main line; null for the main line. */
  branchPly: number | null;
}

const RESULT_RE = /^(1-0|0-1|1\/2-1\/2|\*)$/;
const MOVE_NUMBER_RE = /^\d+\.+$/;

export function tokenizePgn(pgn: string): string[] {
  // Put spaces around move numbers that are glued to moves, e.g. "1.e4" or "1...e5".
  const spaced = pgn
    .replace(/(\d+)\.\.\./g, ' $1... ')
    .replace(/(\d+)\.(?!\.)/g, ' $1. ');

  const tokens: string[] = [];
  const re = /\{[^}]*\}|\(|\)|[^\s{}()]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(spaced))) {
    const t = m[0];
    // Tidy whitespace inside comments (the move-number spacing above can double it).
    tokens.push(t.startsWith('{') ? `{${t.slice(1, -1).replace(/\s+/g, ' ').trim()}}` : t);
  }
  return tokens;
}

/** Parse a PGN string into a tree of move nodes (children are in source order). */
export function parsePgnTree(pgn: string): RawNode[] {
  const tokens = tokenizePgn(pgn);
  const root: RawNode[] = [];
  let i = 0;

  const parseSequence = (children: RawNode[]): void => {
    let attachTo: RawNode[] = children;
    let lastNode: RawNode | null = null;
    let lastParent: RawNode[] | null = null;

    while (i < tokens.length) {
      const t = tokens[i++];
      if (t === '(') {
        if (!lastParent) throw new Error('PGN error: variation with no move to replace');
        parseSequence(lastParent);
        continue; // the main sequence carries on from lastNode
      }
      if (t === ')') return;
      if (t.startsWith('{')) {
        if (lastNode) lastNode.note = t.slice(1, -1).trim();
        continue;
      }
      if (t.startsWith('$')) continue; // NAG
      if (MOVE_NUMBER_RE.test(t) || RESULT_RE.test(t)) continue;

      let node = attachTo.find((n) => n.move === t);
      if (!node) {
        node = { move: t, children: [] };
        attachTo.push(node);
      }
      lastNode = node;
      lastParent = attachTo;
      attachTo = node.children;
    }
  };

  parseSequence(root);
  return root;
}

/** Flatten a PGN tree into its root-to-leaf lines. The first leaf is the main line. */
export function pgnToLines(pgn: string): BookLine[] {
  const root = parsePgnTree(pgn);
  const leaves: { moves: string[]; name: string }[] = [];

  const walk = (children: RawNode[], path: RawNode[]): void => {
    if (children.length === 0) {
      if (path.length === 0) return;
      let name = '';
      for (let k = path.length - 1; k >= 0; k--) {
        if (path[k].note) {
          name = path[k].note as string;
          break;
        }
      }
      leaves.push({ moves: path.map((n) => n.move), name });
      return;
    }
    for (const child of children) {
      walk(child.children, [...path, child]);
    }
  };
  walk(root, []);

  const mainMoves = leaves[0]?.moves ?? [];
  return leaves.map((leaf, idx) => {
    let branchPly: number | null = null;
    if (idx > 0) {
      let k = 0;
      while (k < leaf.moves.length && k < mainMoves.length && leaf.moves[k] === mainMoves[k]) k++;
      branchPly = k;
    }
    return {
      id: idx === 0 ? 'main' : `var-${idx}`,
      name: leaf.name || (idx === 0 ? 'Main line' : `Variation ${idx}`),
      moves: leaf.moves,
      isMain: idx === 0,
      branchPly,
    };
  });
}

/** Format a SAN move with its move number, e.g. "5. d4" or "5... Nf6". */
export function numberSan(ply: number, san: string): string {
  const moveNo = Math.floor(ply / 2) + 1;
  return ply % 2 === 0 ? `${moveNo}. ${san}` : `${moveNo}... ${san}`;
}

/** Format moves as PGN move pairs: "1. e4 e5 2. Nf3 Nc6". */
export function formatMoves(moves: string[]): string {
  const out: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const n = i / 2 + 1;
    out.push(`${n}. ${moves[i]}${moves[i + 1] ? ' ' + moves[i + 1] : ''}`);
  }
  return out.join(' ');
}
