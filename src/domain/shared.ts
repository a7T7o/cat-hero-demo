import { RUNTIME_BASELINE } from '../data/runtime-baseline';
import type { CatId, CommandResult, EngineConfig, ErrorCode, GameEvent, GameEventPayload,
  GameState, RuleError } from './types';

export function cloneState(state: GameState): GameState { return structuredClone(state); }

export function emit(state: GameState, events: GameEvent[], payload: GameEventPayload): void {
  events.push({ ...payload, seq: state.nextSeq++, generation: state.generation });
}

export function isAlive(state: GameState, id: CatId): boolean {
  return state.cats[id].alive && state.cats[id].hp > 0;
}

export function chooseAlive(state: GameState, rule: 'highest' | 'lowest',
  order: readonly CatId[] = RUNTIME_BASELINE.tieOrder): CatId | null {
  let selected: CatId | null = null;
  for (const id of order) {
    if (!isAlive(state, id)) continue;
    if (selected === null || (rule === 'highest'
      ? state.cats[id].hp > state.cats[selected].hp
      : state.cats[id].hp < state.cats[selected].hp)) selected = id;
  }
  return selected;
}

const MESSAGES: Record<ErrorCode, string> = {
  GAME_OVER: '本局已结束，请重新开始。',
  WRONG_PHASE: '当前不在玩家行动阶段。',
  UNKNOWN_CARD: '未知卡牌实例。',
  CARD_NOT_IN_HAND: '这张牌不在手牌中。',
  INSUFFICIENT_ENERGY: '能量不足。',
  INVALID_TARGET: '请选择一只存活的猫。',
  UNEXPECTED_TARGET: '这张牌不需要选择猫目标。',
};
export function ruleError(code: ErrorCode): RuleError { return { code, message: MESSAGES[code] }; }
export function phaseError(state: GameState): RuleError | undefined {
  if (state.result !== null || state.phase === 'GAME_OVER') return ruleError('GAME_OVER');
  if (state.phase !== 'PLAYER_ACTION') return ruleError('WRONG_PHASE');
  return undefined;
}
export function rejected(state: GameState, error: RuleError): CommandResult {
  return { ok: false, state, events: [], error };
}
export function success(state: GameState, events: GameEvent[]): CommandResult {
  state.log.push(...events);
  return { ok: true, state, events };
}
export function catMaxHp(id: CatId, config: EngineConfig): number {
  return config.cats.find(cat => cat.id === id)!.maxHp;
}
