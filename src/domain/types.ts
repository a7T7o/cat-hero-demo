import type { RUNTIME_BASELINE } from '../data/runtime-baseline';

/** 保留只读结构和语义判别字符串，但数值是 number，不把 260 等基线锁成类型。 */
export type WidenNumbers<T> = T extends number ? number : T extends object
  ? { [K in keyof T]: WidenNumbers<T[K]> } : T;
export type EngineConfig = WidenNumbers<typeof RUNTIME_BASELINE>;
export type CardDef = EngineConfig['cards'][number];
export type DamageCardDef = Extract<CardDef, { category: 'damage' }>;
export type CardEffect = CardDef['effects'][number];

export type CatId = 'orange' | 'black' | 'white';
export type Element = 'physical' | 'fire' | 'wind' | 'water' | 'natural';
export type DamageElement = Exclude<Element, 'natural'>;
export type CardTypeId = 'claw' | 'tail_guard' | 'fire_claw' | 'wind_blade'
  | 'water_veil' | 'healing_purr' | 'miao_descend';
export type TurnType = 'normal' | 'charge' | 'heavy';
export type Phase = 'PLAYER_ACTION' | 'END_TURN' | 'GAME_OVER';
export type ResultKind = 'VICTORY' | 'DEFEAT_WIPE' | 'DEFEAT_TIMEOUT';

export interface CatState {
  id: CatId;
  hp: number;
  shield: number;
  alive: boolean;
  burning: boolean;
}
export interface BossState {
  hp: number;
  maxHp: number;
  element: 'wind';
  burningTicks: number;
  charged: boolean;
}
export interface IntentState {
  turnType: TurnType;
  label: '普攻' | '蓄力' | '重击';
  baseDamage: number;
  actualDamage: number;
  targetCatId: CatId | null;
  revealedAtTurn: number;
}
export interface GameStats {
  cardsPlayed: number;
  playedByName: Record<CardTypeId, number>;
  damageDealtToBoss: number;
  overkillToBoss: number;
  damageTakenHp: number;
  damageTakenRaw: number;
  shieldAbsorbed: number;
  healingDone: number;
  healingOverflow: number;
  shieldOverflow: number;
  burnDamageDealt: number;
  overflowCount: number;
  reshuffleCount: number;
}
export interface GameState {
  schemaVersion: '1.0.0';
  rulesVersion: string;
  configSha: string;
  generation: number;
  seed: number;
  turn: number;
  phase: Phase;
  energy: number;
  comboCount: number;
  orangeReductionUsed: boolean;
  cats: Record<CatId, CatState>;
  boss: BossState;
  deck: string[];
  hand: string[];
  discard: string[];
  resolving: string | null;
  intent: IntentState;
  rng: { shuffleState: number; damageState: number };
  stats: GameStats;
  result: ResultKind | null;
  endedOnTurn: number | null;
  log: GameEvent[];
  nextSeq: number;
}
export type Command = { type: 'PLAY_CARD'; cardId: string; targetCatId?: CatId }
  | { type: 'END_TURN' };
export type PlayCardCommand = Extract<Command, { type: 'PLAY_CARD' }>;
export type ErrorCode = 'GAME_OVER' | 'WRONG_PHASE' | 'CARD_NOT_IN_HAND'
  | 'INSUFFICIENT_ENERGY' | 'INVALID_TARGET' | 'UNEXPECTED_TARGET' | 'UNKNOWN_CARD';
export interface RuleError { code: ErrorCode; message: string }
export type CommandResult = { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; state: GameState; events: []; error: RuleError };
export interface LegalAction { cardId: string; targetCatId?: CatId }
export interface DamageInput {
  base: number;
  element: DamageElement;
  pct: number;
  bossHpBefore: number;
  bossMaxHp: number;
  blackAlive: boolean;
  damageOrdinal: number;
}
export interface ElementFactor { numerator: number; denominator: number }
export interface DamageBreakdown {
  base: number;
  element: DamageElement;
  elemNum: number;
  elemDen: number;
  pct: number;
  exactNumerator: number;
  exactDenominator: number;
  roundedBase: number;
  blackBonus: number;
  comboBonus: number;
  total: number;
}

interface CardEventIdentity { cardId: string; cardType: CardTypeId; cardName: string }
export type GameEventPayload =
  | { type: 'GAME_STARTED'; seed: number; rulesVersion: string; configSha: string }
  | { type: 'DECK_SHUFFLED'; deckCount: number }
  | { type: 'DECK_RESHUFFLED'; deckCount: number; discardBeforeCount: number }
  | { type: 'DRAW_SKIPPED'; remainingRequested: number }
  | ({ type: 'CARD_DRAWN'; handSize: number } & CardEventIdentity)
  | ({ type: 'CARD_OVERFLOWED'; handSize: number } & CardEventIdentity)
  | { type: 'TURN_STARTED'; turn: number; energy: number }
  | { type: 'INTENT_REVEALED'; turn: number; intent: IntentState }
  | ({ type: 'CARD_PLAYED'; cost: number; energyAfter: number } & CardEventIdentity)
  | ({ type: 'BOSS_DAMAGED'; pct: number; elementMult: string; breakdown: DamageBreakdown;
       hpBefore: number; hpAfter: number; comboCountAfter: number } & CardEventIdentity)
  | { type: 'BURN_APPLIED'; ticksAfter: number; damagePerTick: number; refreshed: boolean }
  | { type: 'BURN_TICK'; damage: number; hpBefore: number; hpAfter: number;
      ticksBefore: number; ticksAfter: number }
  | { type: 'SHIELD_GAINED'; targetCatId: CatId; requested: number; before: number;
      after: number; gained: number; overflow: number }
  | { type: 'BURN_CLEARED'; targetCatId: CatId; by: 'water_veil' }
  | { type: 'HEALED'; targetCatId: CatId; targetName: string; base: number;
      whiteBonus: number; before: number; after: number; actual: number; overflow: number }
  | { type: 'CARD_DISCARDED'; cardId: string; cardType: CardTypeId }
  | { type: 'CAT_DAMAGED'; source: 'boss'; turn: number; targetCatId: CatId;
      raw: number; orangeReduction: number; afterReduction: number; shieldBefore: number;
      shieldAbsorbed: number; shieldAfter: number; hpBefore: number; hpAfter: number;
      hpLoss: number; overkill: number; downed: boolean }
  | { type: 'CAT_DOWNED'; targetCatId: CatId; turn: number }
  | { type: 'BOSS_ACTED'; turn: number; turnType: TurnType; label: IntentState['label'];
      rawDamage: number; targetCatId: CatId | null; chargedAfter: boolean; retargeted?: boolean }
  | { type: 'GAME_ENDED'; result: ResultKind; endedOnTurn: number; bossHp: number;
      catsHp: Record<CatId, number> };
export type GameEvent = GameEventPayload & { seq: number; generation: number };
export type EventType = GameEvent['type'];

export interface IntentPreview {
  turnType: TurnType;
  actualDamage: number;
  targetCatId: CatId | null;
  orangeReduction: number;
  afterReduction: number;
  predictedShieldAbsorb: number;
  predictedHpDamage: number;
  predictedHpLoss: number;
  wouldOverkill: number;
  targetWouldDie: boolean;
  /** false 时不会发生 Boss 行动；包括终局、无存活目标及燃烧必杀。 */
  canAct: boolean;
  burnWillDefeatBoss: boolean;
  retargeted?: boolean;
  hpBefore?: number;
  hpAfter?: number;
}
export type PreviewCategory = 'damage' | 'shield' | 'heal';
interface PreviewBase {
  legal: true;
  cardId: string;
  cardType: CardTypeId;
  category: PreviewCategory;
  cost: number;
}
export interface DamagePreview extends PreviewBase {
  kind: 'damage'; category: 'damage'; targetCatId: null;
  base: number;
  min: number;
  max: number;
  expected: DamageBreakdown;
  minBreakdown: DamageBreakdown;
  maxBreakdown: DamageBreakdown;
  blackBonus: number;
  comboBonus: number;
  burnWillApply: boolean;
  burnIncrement: number;
  drawCount: number;
  conditions: string[];
}
export interface ShieldPreview extends PreviewBase {
  kind: 'shield'; category: 'shield'; cardType: 'tail_guard' | 'water_veil';
  targetCatId: CatId;
  targetName: string;
  before: number;
  after: number;
  gained: number;
  overflow: number;
  clearBurnWillTrigger: boolean;
}
export interface HealPreview extends PreviewBase {
  kind: 'heal'; category: 'heal'; cardType: 'healing_purr';
  targetCatId: CatId;
  targetName: string;
  base: number;
  whiteBonus: number;
  before: number;
  after: number;
  actual: number;
  overflow: number;
}
export interface InvalidPreview { legal: false; error: RuleError }
export type CardPreview = DamagePreview | ShieldPreview | HealPreview | InvalidPreview;
