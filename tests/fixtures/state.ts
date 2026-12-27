import { createInitialState, createCardInstances } from '../../src/domain';
import type { CatId, CommandResult, EngineConfig, EventType, GameEvent, GameState } from '../../src/domain';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';

export function fixture(seed = 20261221, config: EngineConfig = RUNTIME_BASELINE): GameState {
  return createInitialState(seed, 1, config);
}

export function putInHand(state: GameState, ...cardIds: string[]): GameState {
  for (const cardId of cardIds) {
    if (state.hand.includes(cardId)) continue;
    state.deck = state.deck.filter(id => id !== cardId);
    state.discard = state.discard.filter(id => id !== cardId);
    state.hand.push(cardId);
  }
  return state;
}

export function partition(state: GameState, hand: number, deck: number, discard: number): GameState {
  const cards = createCardInstances(RUNTIME_BASELINE);
  if (hand + deck + discard !== cards.length) throw new Error('fixture partition must retain all card instances');
  state.hand = cards.slice(0, hand);
  state.deck = cards.slice(hand, hand + deck);
  state.discard = cards.slice(hand + deck);
  state.resolving = null;
  return state;
}

export function setCat(state: GameState, id: CatId, fields: Partial<GameState['cats'][CatId]>): GameState {
  Object.assign(state.cats[id], fields);
  if (fields.hp !== undefined) state.cats[id].alive = fields.hp > 0;
  return state;
}

export function accepted(result: CommandResult): Extract<CommandResult, { ok: true }> {
  if (!result.ok) throw new Error(`unexpected command rejection ${result.error.code}`);
  return result;
}

export function eventOf<T extends EventType>(events: readonly GameEvent[], type: T): Extract<GameEvent, { type: T }> {
  const event = events.find(event => event.type === type);
  if (!event) throw new Error(`missing event ${type}`);
  return event as Extract<GameEvent, { type: T }>;
}

export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}
