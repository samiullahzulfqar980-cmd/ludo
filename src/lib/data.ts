export interface Puzzle {
  id: string; title: string; theme: string; rating: number;
  fen: string; // player to move
  solution: string[]; // UCI moves: player, opponent, player...
  hint: string; explanation: string;
}

export const PUZZLES: Puzzle[] = [
  {
    id: 'mate-back-rank', title: 'Back-rank mate', theme: 'Mate in 1', rating: 900,
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    solution: ['e1e8'],
    hint: 'The black king is trapped behind its own pawns. Use the rook.',
    explanation: 'Re8# — the rook lands on the back rank and the king has no escape square.',
  },
  {
    id: 'mate-scholars', title: "Scholar's mate", theme: 'Mate in 1', rating: 800,
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1',
    solution: ['h5f7'],
    hint: 'f7 is defended only by the king — and your bishop covers it.',
    explanation: 'Qxf7# — the classic two-move trap. The bishop on c4 guards f7.',
  },
  {
    id: 'mate-queen-corner', title: 'Queen mate in the corner', theme: 'Mate in 1', rating: 950,
    fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
    solution: ['f7g7'],
    hint: 'Bring the queen right next to the king — your king protects her.',
    explanation: 'Qg7# — supported by the white king on g6, the queen covers every flight square.',
  },
  {
    id: 'fork-knight', title: 'Knight fork', theme: 'Fork', rating: 1200,
    fen: 'q3k3/8/8/3N4/8/8/8/2K5 w - - 0 1',
    solution: ['d5c7', 'e8e7', 'c7a8'],
    hint: 'One knight move attacks both the king AND the queen.',
    explanation: 'Nc7+ forks king and queen on a8. After ...Ke7, Nxa8 wins the queen.',
  },
  {
    id: 'mate-in-2-rooks', title: 'Smothered mate', theme: 'Mate in 1', rating: 1450,
    fen: '6rk/6pp/8/4N3/8/8/8/6K1 w - - 0 1',
    solution: ['e5f7'],
    hint: 'The black king is smothered by its own rook and pawns. One knight move finishes it.',
    explanation: 'Nf7# — a smothered mate: the knight checks the king, but the king’s own rook on g8 and pawns on g7/h7 block every escape.',
  },
  {
    id: 'discovered-check', title: 'Discovered check', theme: 'Discovered attack', rating: 1300,
    fen: '4k3/1q6/8/8/4B3/8/8/4R1K1 w - - 0 1',
    solution: ['e4b7', 'e8d7'],
    hint: 'Move the bishop — the rook behind it is aiming at the king, and the bishop captures something on the way.',
    explanation: 'Bxb7+ wins the queen with discovered check from the e1 rook.',
  },
  {
    id: 'en-passant', title: 'En passant!', theme: 'En passant', rating: 1100,
    fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    solution: ['e5d6'],
    hint: 'Black just played d7–d5, passing your pawn. Pawns can capture “in passing”.',
    explanation: 'exd6 e.p. — the special en-passant capture removes the pawn that just double-moved.',
  },
  {
    id: 'promotion-mate', title: 'Promote to mate', theme: 'Promotion', rating: 1500,
    fen: '7k/P7/6K1/8/8/8/8/8 w - - 0 1',
    solution: ['a7a8q'],
    hint: 'The pawn promotes on a8 — with check along the whole rank.',
    explanation: 'a8=Q# — the new queen checks along rank 8 while the white king on g6 covers every flight square (g7, g8, h7).',
  },
  {
    id: 'mate-in-2-queen', title: 'Queen back-rank finish', theme: 'Mate in 2', rating: 1600,
    fen: 'n5k1/1b3ppp/8/8/8/8/5PPP/R2Q2K1 w - - 0 1',
    solution: ['a1a8', 'b7a8', 'd1d8'],
    hint: 'Sacrifice the rook on a8 first, then finish with the queen on the back rank.',
    explanation: 'Ra8+ Bxa8 drags the bishop to a8 (where it no longer guards the back rank), then Qd8# — the black king is trapped behind its own pawns.',
  },
  {
    id: 'hanging-queen', title: 'Skewer the queen', theme: 'Skewer', rating: 1700,
    fen: '8/3q4/4k3/8/8/8/6B1/7K w - - 0 1',
    solution: ['g2h3', 'e6d6', 'h3d7'],
    hint: 'Put the bishop on the long diagonal so it checks the king with the queen hiding right behind him.',
    explanation: 'Bh3+ is a skewer along the h3–e6–d7 diagonal: the king must step aside, and Bxd7 wins the queen that was hiding behind him.',
  },
];

/** Opera Game — Morphy, 1858 (famous miniatures for the Watch screen). */
export const FEATURED_PGN = `[Event "Opera Game"] [Site "Paris"] [White "Paul Morphy"] [Black "Duke of Brunswick & Count Isouard"] 1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#`;

export interface LessonStep { fen: string; title: string; text: string }
export interface Lesson { id: string; title: string; blurb: string; icon: string; minutes: number; steps: LessonStep[] }

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const LESSONS: Lesson[] = [
  {
    id: 'pieces', title: 'Meet the pieces', blurb: 'How every piece moves and captures.', icon: '♞', minutes: 3,
    steps: [
      { fen: START, title: 'The starting position', text: 'Each player has 16 pieces: a king, queen, two rooks, two bishops, two knights and eight pawns. White moves first.' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', title: 'Pawns', text: 'Pawns move one square forward (two from their starting square) and capture diagonally forward. Reaching the far rank promotes them — usually to a queen.' },
      { fen: '8/8/8/3N4/8/8/8/4K2k w - - 0 1', title: 'Knights', text: 'Knights move in an “L”: two squares one way and one square sideways. They are the only pieces that can jump over others.' },
      { fen: '8/8/8/3B4/3R4/8/8/4K2k w - - 0 1', title: 'Bishops and rooks', text: 'Bishops slide diagonally any distance. Rooks slide horizontally and vertically. Neither can jump.' },
      { fen: '8/8/8/3Q4/8/8/8/4K2k w - - 0 1', title: 'Queen and king', text: 'The queen combines rook + bishop moves and is the strongest piece. The king moves one square in any direction — keep it safe, the game ends when it is checkmated.' },
    ],
  },
  {
    id: 'checkmate', title: 'Check, checkmate & stalemate', blurb: 'The three ways a game can end.', icon: '♚', minutes: 3,
    steps: [
      { fen: '4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1', title: 'Check!', text: 'When the king is under attack it is in check. Your opponent must get out of check on their next move: move the king, block the attack, or capture the attacking piece.' },
      { fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', title: 'Checkmate', text: 'Checkmate: the king is in check and has no legal escape. The game ends immediately — here Re8 is mate because Black’s own pawns trap the king.' },
      { fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', title: 'Stalemate is a draw', text: 'If a player to move is NOT in check but has no legal moves, it is stalemate — an automatic draw. Attackers must be careful not to stalemate by accident!' },
    ],
  },
  {
    id: 'openings', title: 'Opening principles', blurb: 'Control the centre, develop, castle.', icon: '♟', minutes: 4,
    steps: [
      { fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', title: 'Fight for the centre', text: '1. e4 claims central space and opens lines for the bishop and queen. Central pawns control the most squares.' },
      { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 1', title: 'Develop your pieces', text: '2. Nf3 develops a knight toward the centre and attacks e5. In the first moves, bring knights and bishops out — don’t move the same piece twice without a reason.' },
      { fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1', title: 'Castle early', text: 'Castling tucks your king behind pawns and connects your rooks. Try the Analyse board: play 1.e4 e5 2.Nf3 Nc6 3.Bc4 and castle kingside.' },
    ],
  },
  {
    id: 'tactics', title: 'Tactics: forks, pins & skewers', blurb: 'Patterns that win material.', icon: '⚔', minutes: 5,
    steps: [
      { fen: 'q3k3/8/8/3N4/8/8/8/2K5 w - - 0 1', title: 'The fork', text: 'Nc7+ attacks the king on e8 and the queen on a8 at once. The king must move, then Nxa8 wins the queen. Knights are fork machines.' },
      { fen: '4k3/1q6/8/8/4B3/8/8/4R1K1 w - - 0 1', title: 'Discovered attacks', text: 'Bxb7+ captures the queen AND uncovers the rook’s check on the e-file. Two threats in one move — that is tactics in action.' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', title: 'Train your eye', text: 'Forks, pins, skewers, discovered attacks and mate patterns repeat constantly. Solve a few puzzles a day in the Puzzles tab to make them automatic.' },
    ],
  },
];

export interface LobbyGame { id: string; player: string; rating: number; title?: string; variant: string; tcLabel: string; tc: string; rated: boolean; color?: 'w' | 'b' }
export const LOBBY: LobbyGame[] = [
  { id: 'l1', player: 'MagnusFan99', rating: 2143, title: 'FM', variant: 'standard', tcLabel: '5+0', tc: '5+0', rated: true },
  { id: 'l2', player: 'KnightRiderPK', rating: 1680, variant: 'standard', tcLabel: '3+2', tc: '3+2', rated: true },
  { id: 'l3', player: 'aisha950', rating: 1420, variant: 'chess960', tcLabel: '10+0', tc: '10+0', rated: false },
  { id: 'l4', player: 'DefenderX', rating: 1905, variant: 'standard', tcLabel: '15+10', tc: '15+10', rated: true },
  { id: 'l5', player: 'CrazyHouseKing', rating: 1754, variant: 'crazyhouse', tcLabel: '3+0', tc: '3+0', rated: true },
  { id: 'l6', player: 'AtomicAce', rating: 1210, variant: 'atomic', tcLabel: '5+3', tc: '5+3', rated: false },
  { id: 'l7', player: 'SilentStorm', rating: 2018, variant: 'kingOfTheHill', tcLabel: '5+0', tc: '5+0', rated: true },
  { id: 'l8', player: 'HordeBreaker', rating: 1588, variant: 'horde', tcLabel: '10+5', tc: '10+5', rated: false },
];

export interface Tournament { id: string; name: string; tc: string; players: number; startsIn: string; pointsLeader: string; variant: string }
export const TOURNAMENTS: Tournament[] = [
  { id: 't1', name: 'Hourly Blitz Arena', tc: '3+2 Blitz', players: 2841, startsIn: '12 min', pointsLeader: 'DrNykterstein', variant: 'standard' },
  { id: 't2', name: 'Daily Rapid Championship', tc: '10+5 Rapid', players: 1104, startsIn: '2 h 14 min', pointsLeader: '—', variant: 'standard' },
  { id: 't3', name: 'Chess960 Arena', tc: '5+0 · 960', players: 463, startsIn: '38 min', pointsLeader: 'FirouzjaFan', variant: 'chess960' },
  { id: 't4', name: 'Crazyhouse Weekly', tc: '3+0 · Crazyhouse', players: 517, startsIn: '1 d 3 h', pointsLeader: 'JannLee', variant: 'crazyhouse' },
];

export interface Broadcast { id: string; title: string; round: string; players: string; viewers: number; live: boolean }
export const BROADCASTS: Broadcast[] = [
  { id: 'b1', title: 'Candidates Tournament 2026', round: 'Round 9 · Gukesh vs Nakamura', players: 'Gukesh D., Nakamura H. +6', viewers: 41208, live: true },
  { id: 'b2', title: 'Opera Game — Morphy’s masterpiece', round: 'Classic · Paris 1858', players: 'Morphy vs Duke & Count', viewers: 3811, live: false },
  { id: 'b3', title: 'Speed Chess Championship', round: 'Quarter-final', players: 'Carlsen M., Firouzja A. +2', viewers: 18934, live: true },
];

export interface Leader { name: string; rating: number; country: string; title?: string }
export const LEADERS: Leader[] = [
  { name: 'MagCarlsen', rating: 2831, country: 'Norway', title: 'GM' },
  { name: 'Nakamura', rating: 2802, country: 'United States', title: 'GM' },
  { name: 'Gukesh', rating: 2784, country: 'India', title: 'GM' },
  { name: 'Firouzja', rating: 2775, country: 'France', title: 'GM' },
  { name: 'Praggnanandhaa', rating: 2767, country: 'India', title: 'GM' },
  { name: 'So', rating: 2755, country: 'United States', title: 'GM' },
  { name: 'Wei Yi', rating: 2752, country: 'China', title: 'GM' },
  { name: 'Aronian', rating: 2748, country: 'United States', title: 'GM' },
];

export const BOT_PERSONAS: { name: string; rating: number; flag: string }[] = [
  { name: 'Stockfish-ish', rating: 2400, flag: '🤖' },
  { name: 'KnightRiderPK', rating: 1700, flag: '🇵🇰' },
  { name: 'aisha950', rating: 1450, flag: '🇵🇰' },
  { name: 'SilentStorm', rating: 2010, flag: '⚡' },
  { name: 'DefenderX', rating: 1900, flag: '🛡️' },
  { name: 'BeginnerBot', rating: 800, flag: '🌱' },
];

export function parseTc(tc: string): { base: number; inc: number } {
  if (tc === 'unlimited' || tc === '∞') return { base: 0, inc: 0 };
  const [b, i] = tc.split('+').map((n) => parseInt(n, 10));
  return { base: (b ?? 0) * 60, inc: i ?? 0 };
}
export const TC_OPTIONS: { label: string; value: string; speed: string }[] = [
  { label: '1+0', value: '1+0', speed: 'Bullet' },
  { label: '3+2', value: '3+2', speed: 'Blitz' },
  { label: '5+0', value: '5+0', speed: 'Blitz' },
  { label: '10+0', value: '10+0', speed: 'Rapid' },
  { label: '15+10', value: '15+10', speed: 'Rapid' },
  { label: '∞', value: 'unlimited', speed: 'Unlimited' },
];
