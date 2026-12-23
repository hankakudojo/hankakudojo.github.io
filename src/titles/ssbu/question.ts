// SSBU questions: a move of the opponent against the defender's counterattacks.
import { shuffle } from "../../core/random.ts";
import { judge } from "../../punish/judge.ts";
import { chooseOptions, type Question } from "../../punish/question.ts";
import type { Puzzle, SsbuData } from "./data.ts";
import { advantage, asDefender, candidates, DEFENDER_NAME, offered, type Fighter, type Move } from "./rules.ts";

export interface SsbuQuestion extends Question {
  move: Move;
  attacker: Fighter;
  defender: Fighter;
  disadvantage: number;
}

export function fighter(data: SsbuData, id: string): Fighter {
  const f = data.fighters.get(id);
  if (!f) throw new Error(`unknown fighter: ${id}`);
  return f;
}

// The same fighter as 自キャラ, under the name it has there
function defenderOf(data: SsbuData, id: string): Fighter {
  const f = fighter(data, id);
  return { ...f, name: DEFENDER_NAME[asDefender(id)] ?? f.name };
}

export function findMove(data: SsbuData, fighterId: string, moveId: string): Move {
  const m = data.moves.find((x) => x.fighter === fighterId && x.id === moveId);
  if (!m) throw new Error(`unknown move: ${fighterId} ${moveId}`);
  return m;
}

export function questionFor(data: SsbuData, move: Move, defenderId: string, key: string): SsbuQuestion {
  const attacker = fighter(data, move.fighter);
  const defender = defenderOf(data, defenderId);
  const options = data.oos.get(defenderId);
  if (!options?.length) throw new Error(`no counterattacks in oos.csv: ${defenderId}`);
  const verdicts = judge(candidates(move, attacker, defender, offered(options, move, attacker, defender.jumpsquat)));
  return { ...chooseOptions(verdicts, key), move, attacker, defender, disadvantage: -advantage(move) };
}

// 今日のお題: the key is title, number, move and defender, so everyone with the same 自キャラ gets the same choices
export function dailyQuestions(data: SsbuData, puzzle: Puzzle, defenderId: string): SsbuQuestion[] {
  return puzzle.moves.map((id) =>
    questionFor(data, findMove(data, puzzle.opponent, id), defenderId, `ssbu:${puzzle.number}:${id}:${defenderId}`),
  );
}

// キャラを選んで特訓: every move of the opponent (or the given ones, to retry the missed),
// in random order, with choices that change each time
export function trainingQuestions(
  data: SsbuData,
  opponentId: string,
  defenderId: string,
  rand: () => number,
  moveIds?: readonly string[],
): SsbuQuestion[] {
  const pool = data.moves.filter((m) => m.fighter === opponentId && (!moveIds || moveIds.includes(m.id)));
  return shuffle(pool, rand).map((m) => questionFor(data, m, defenderId, `training:${(rand() * 2 ** 32) >>> 0}`));
}

// ランダム5問クイズ: a move each of different opponents. As in 今日のお題 (README「1 日 5 技の選び方」), at most
// one move that hardly anything punishes, and no two with the same disadvantage, which would look alike
const MILD = 8;
export function randomMoves(data: SsbuData, rand: () => number, count = 5): Move[] {
  const picked: Move[] = [];
  for (const { fighter: f } of shuffle(trainingOpponents(data), rand)) {
    const m = shuffle(movesOf(data, f.id), rand)[0];
    if (!m) continue;
    const d = -advantage(m);
    if (picked.some((p) => -advantage(p) === d || (d <= MILD && -advantage(p) <= MILD))) continue;
    picked.push(m);
    if (picked.length === count) break;
  }
  return picked;
}

export function randomQuestions(data: SsbuData, moves: readonly Move[], defenderId: string, rand: () => number): SsbuQuestion[] {
  return moves.map((m) => questionFor(data, m, defenderId, `random:${(rand() * 2 ** 32) >>> 0}`));
}

// A question whose options were fixed earlier (a saved game), judged with the current data.
// An option since removed from the data drops out; one no longer offered against this opponent stays.
export function questionWithOptions(
  data: SsbuData,
  opponentId: string,
  moveId: string,
  defenderId: string,
  optionIds: readonly string[],
): SsbuQuestion {
  const move = findMove(data, opponentId, moveId);
  const attacker = fighter(data, opponentId);
  const defender = defenderOf(data, defenderId);
  const all = judge(candidates(move, attacker, defender, data.oos.get(defenderId) ?? []));
  const options = optionIds.flatMap((id) => all.filter((v) => v.id === id));
  const answer = options.filter((v) => v.punishes).map((v) => v.id);
  return { options, answer, move, attacker, defender, disadvantage: -advantage(move) };
}

// Opponents of 特訓: every fighter with at least one move in the data, in fighter-number order
export function trainingOpponents(data: SsbuData): { fighter: Fighter; moves: number }[] {
  const counts = new Map<string, number>();
  for (const m of data.moves) counts.set(m.fighter, (counts.get(m.fighter) ?? 0) + 1);
  return [...data.fighters.values()].flatMap((f) => {
    const moves = counts.get(f.id) ?? 0;
    return moves > 0 ? [{ fighter: f, moves }] : [];
  });
}

// Moves in move-list order (横強 → … → 空中攻撃), as in data/ssbu/moves.csv
export function movesOf(data: SsbuData, opponentId: string): Move[] {
  return data.moves.filter((m) => m.fighter === opponentId);
}
