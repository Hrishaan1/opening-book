export type Side = 'white' | 'black';

export interface Opening {
  id: string;
  numeral: string;
  name: string;
  /** Short name for the chapter tab. */
  short: string;
  sub: string;
  /** The side this chapter is chiefly written for. The other side can still be drilled. */
  side: Side;
  eco: string;
  blurb: string;
  /** Handwritten note in the margin. */
  margin: string;
  /**
   * A small PGN tree. Variations in parentheses are alternative branches.
   * A {comment} on the final move of a branch names that line.
   */
  pgn: string;
}

export const OPENINGS: Opening[] = [
  {
    id: 'italian',
    numeral: 'I',
    name: 'Italian Game',
    short: 'Italian',
    sub: 'Giuoco Piano',
    side: 'white',
    eco: 'C50–C54',
    blurb:
      'White puts pawns on e4 and d4 and develops with Bc4 and Nf3. The aim is a broad centre, quick castling and a slow, steady attack on f7. It is one of the oldest openings on record, and still one of the soundest.',
    margin: 'Watch the bishop on c4. It stares at f7, the soft square.',
    pgn: `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5
      (3... Nf6 4. d3 Bc5 5. c3 d6 6. O-O O-O 7. Re1 a6 8. Bb3 Ba7 9. Nbd2 Ne7 10. Nf1 Ng6 {Two Knights Defence: the quiet 4.d3})
      (3... Be7 4. d4 exd4 5. Nxd4 Nf6 6. Nc3 O-O 7. Be3 d6 8. f3 {Hungarian Defence: 3...Be7})
      4. c3 Nf6
      (4... Qe7 5. d4 Bb6 6. O-O d6 7. h3 Nf6 8. Re1 O-O {Close variation: 4...Qe7})
      5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 d5 9. exd5 Nxd5 10. Qb3 Nce7 11. O-O O-O {Giuoco Piano: the main road}`,
  },
  {
    id: 'london',
    numeral: 'II',
    name: 'London System',
    short: 'London',
    sub: 'The quiet stone wall',
    side: 'white',
    eco: 'D02',
    blurb:
      'A calm setup that White can play against almost anything. The bishop comes out first, pawns take c3 and e3, and the pieces settle into a comfortable house. Then White pushes f4 and looks for a kingside attack.',
    margin: 'Same house, different doors: ...d5, ...e6 and ...c5 all reach the same room.',
    pgn: `1. d4 d5 2. Bf4 Nf6
      (2... c5 3. e3 Nc6 4. Nf3 Bg4 5. c3 e6 6. Nbd2 Bd6 7. Bg3 Nf6 8. Bd3 O-O {Old main line: 2...c5})
      (2... e6 3. e3 c5 4. c3 Nc6 5. Nd2 Bd6 6. Bg3 Nge7 7. Ngf3 O-O 8. Bd3 b6 9. Ne5 Bb7 {Classical move order: 2...e6})
      3. e3 e6 4. Nf3 c5
      (4... Be7 5. Bd3 O-O 6. Nbd2 b6 7. Ne5 Bb7 8. O-O Nbd7 {Classical: 4...Be7})
      5. c3 Nc6 6. Nbd2 Bd6 7. Bg3 O-O 8. Bd3 b6 9. Ne5 Bb7 10. f4 {London System: main line}`,
  },
  {
    id: 'ruy-lopez',
    numeral: 'III',
    name: 'Ruy Lopez',
    short: 'Ruy Lopez',
    sub: 'The Spanish Game',
    side: 'white',
    eco: 'C60–C99',
    blurb:
      'White pins his hopes on the bishop at b5, which questions the knight on c6. The centre grows slowly with d4 and c3, and White keeps a long, quiet grip on the position. It has been the favourite of world champions for more than a century.',
    margin: 'The bishop asks the c6 knight an awkward question. The answer takes time.',
    pgn: `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6
      (3... Nf6 4. O-O Nxe4 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5 8. Qxd8+ Kxd8 {Berlin Defence: the endgame road})
      (3... d6 4. d4 exd4 5. Nxd4 Bd7 6. Nc3 Nf6 7. O-O Be7 {Steinitz Defence})
      (3... Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Bxc3 9. d5 {Classical Defence: 3...Bc5})
      4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 {Closed Ruy Lopez: main line}`,
  },
  {
    id: 'sicilian',
    numeral: 'IV',
    name: 'Sicilian Defence',
    short: 'Sicilian',
    sub: 'For Black: the Najdorf and its kin',
    side: 'black',
    eco: 'B20–B99',
    blurb:
      'Black answers 1. e4 with 1... c5 and trades a wing pawn for White’s centre pawn. The game becomes lopsided at once: White gets space and a lead in development, Black gets a half-open c-file and real chances. It is the sharpest reply to 1. e4.',
    margin: 'A wing pawn for a centre pawn, and a half-open c-file thrown in. A fair trade.',
    pgn: `1. e4 c5 2. Nf3 d6
      (2... Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5 6. Ndb5 d6 7. Bg5 a6 8. Na3 b5 {Sveshnikov Defence})
      (2... e6 3. d4 cxd4 4. Nxd4 Nc6 5. Nc3 Qc7 6. Be3 a6 7. Qd2 Nf6 {Taimanov Defence})
      3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6
      (5... g6 6. Be3 Bg7 7. f3 O-O 8. Qd2 Nc6 9. Bc4 Bd7 10. O-O-O {Dragon: Yugoslav Attack})
      6. Be3 e5
      (6... e6 7. f3 Be7 8. Qd2 O-O 9. O-O-O Nbd7 10. g4 b5 {Scheveningen: English Attack with g4})
      7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7 {Najdorf: English Attack main line}`,
  },
  {
    id: 'caro-kann',
    numeral: 'V',
    name: 'Caro-Kann Defence',
    short: 'Caro-Kann',
    sub: 'For Black: solid and hard to break',
    side: 'black',
    eco: 'B10–B19',
    blurb:
      'Black backs up ...d5 with ...c6, lets White take on e4, and recaptures with a knight. The bishop steps out to f5 before ...e6 closes it in. Black gets a sound position that is hard to crack and easy to understand.',
    margin: 'The bishop on f5 is the pride of the house. Keep it breathing.',
    pgn: `1. e4 c6 2. d4 d5 3. Nc3
      (3. e5 Bf5 4. Nf3 e6 5. Be2 c5 6. Be3 Qb6 7. Nc3 Nc6 {Advance variation})
      (3. exd5 cxd5 4. Bd3 Nc6 5. c3 Nf6 6. Bf4 Bg4 7. Qb3 Qd7 {Exchange variation})
      3... dxe4
      4. Nxe4 Bf5
      (4... Nd7 5. Nf3 Ngf6 6. Nxf6+ Nxf6 7. Bc4 Bg4 8. Be3 e6 9. h3 Bh5 {Karpov variation})
      5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 {Classical Caro-Kann: main line}`,
  },
  {
    id: 'french',
    numeral: 'VI',
    name: 'French Defence',
    short: 'French',
    sub: 'For Black: the closed fortress',
    side: 'black',
    eco: 'C00–C19',
    blurb:
      'Black meets 1. e4 with 1... e6 and 2... d5. The pawn chain is cramped, but it is strong. Black counterattacks the centre with ...c5 and ...Qb6, and later works on the queenside where White is slow to castle.',
    margin: 'White’s pawns point to the kingside. Black’s answer lives on the queenside.',
    pgn: `1. e4 e6 2. d4 d5 3. Nc3
      (3. Nd2 Nf6 4. e5 Nfd7 5. Bd3 c5 6. c3 Nc6 7. Ne2 Qb6 {Tarrasch variation})
      (3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. a3 Nh6 7. b4 cxd4 8. cxd4 Nf5 9. Bb2 Bd7 10. Nc3 {Advance variation})
      3... Bb4
      (3... dxe4 4. Nxe4 Nd7 5. Nf3 Ngf6 6. Nxf6+ Nxf6 7. Bd3 c5 8. dxc5 Bxc5 9. Qe2 Qc7 10. Bd2 {Rubinstein variation})
      4. e5 c5 5. a3 Bxc3+ 6. bxc3 Ne7 7. Qg4 Qc7
      (7... O-O 8. Bd3 Nbc6 9. Qh5 Ng6 10. Nf3 Qc7 11. Be3 {Winawer: 7...O-O})
      8. Qxg7 Rg8 9. Qxh7 cxd4 10. Ne2 Nbc6 11. f4 dxc3 12. Qd3 {Winawer: Poisoned Pawn main line}`,
  },
];

export function findOpening(id: string): Opening | undefined {
  return OPENINGS.find((o) => o.id === id);
}
