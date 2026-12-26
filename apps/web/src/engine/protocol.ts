import { LEVELS, Player, type Choice } from '@kydai/engine';
import { START_FEN, type Move } from '@kydai/rules';

export interface EngineRequest {
  id: number;
  kind: 'play' | 'hint';
  level: number;
  startFen: string;
  moves: Move[];
}
export interface EngineReply {
  id: number;
  choice: Choice;
}

let player: Player | null = null;
let lastLength = 0;

export function answer(req: EngineRequest): EngineReply {
  player ??= new Player();
  if (req.moves.length < lastLength) player.newGame();
  lastLength = req.moves.length;
  const level = LEVELS[(req.kind === 'hint' ? 6 : req.level) - 1]!;
  if (req.kind === 'play') return { id: req.id, choice: player.choose(req.startFen || START_FEN, req.moves, level) };
  return { id: req.id, choice: player.choose(req.startFen, req.moves, { ...level, limits: { ms: 1500 } }) };
}
