import { RUNTIME_BASELINE } from '../data/runtime-baseline';
import { CAT_IDS, CARD_TYPES, CONFIG_SHA256, DEFAULT_SEED, TURN_LIMIT } from './constants';
import { createCardInstances, getCardDef } from './cards';
import { calculateDamage } from './damage';
import { calculateCatHit, damageInput, energyForTurn, makeIntent, previewCard, resolveIntentTarget } from './queries';
import { fisherYates, mulberry32Next, pctFromU } from './random';
import { chooseAlive, cloneState, emit, isAlive, phaseError, rejected, ruleError, success } from './shared';
import type { CatId, CommandResult, EngineConfig, GameEvent, GameState, GameStats,
  PlayCardCommand, ResultKind } from './types';

function emptyStats(): GameStats {
  return { cardsPlayed: 0, playedByName: Object.fromEntries(CARD_TYPES.map(id => [id, 0])) as GameStats['playedByName'],
    damageDealtToBoss: 0, overkillToBoss: 0, damageTakenHp: 0, damageTakenRaw: 0,
    shieldAbsorbed: 0, healingDone: 0, healingOverflow: 0, shieldOverflow: 0,
    burnDamageDealt: 0, overflowCount: 0, reshuffleCount: 0 };
}

/** 以下带 events 的函数仅在命令私有副本上操作，公共接口从不修改入参。 */
function drawCards(s: GameState, requested: number, events: GameEvent[], config: EngineConfig): void {
  for (let k = 0; k < requested; k++) {
    if (s.deck.length === 0) {
      if (s.discard.length === 0) {
        emit(s, events, { type: 'DRAW_SKIPPED', remainingRequested: requested - k });
        break;
      }
      const discardBeforeCount = s.discard.length;
      const shuffled = fisherYates(s.discard, s.rng.shuffleState);
      s.deck = shuffled.cards;
      s.rng.shuffleState = shuffled.state;
      s.discard = [];
      s.stats.reshuffleCount++;
      emit(s, events, { type: 'DECK_RESHUFFLED', deckCount: s.deck.length, discardBeforeCount });
    }
    const cardId = s.deck.shift()!;
    const def = getCardDef(cardId, config)!;
    const identity = { cardId, cardType: def.id, cardName: def.name };
    s.hand.push(cardId);
    emit(s, events, { type: 'CARD_DRAWN', ...identity, handSize: s.hand.length });
    if (s.hand.length > config.hand.maxSize) {
      s.hand.pop();
      s.discard.push(cardId);
      s.stats.overflowCount++;
      emit(s, events, { type: 'CARD_OVERFLOWED', ...identity, handSize: s.hand.length });
    }
  }
}

function finish(s: GameState, result: ResultKind, events: GameEvent[]): void {
  s.result = result;
  s.phase = 'GAME_OVER';
  s.endedOnTurn = s.turn;
  emit(s, events, { type: 'GAME_ENDED', result, endedOnTurn: s.turn, bossHp: s.boss.hp,
    catsHp: { orange: s.cats.orange.hp, black: s.cats.black.hp, white: s.cats.white.hp } });
}

function damageCat(s: GameState, targetCatId: CatId, raw: number,
  events: GameEvent[], config: EngineConfig): void {
  const cat = s.cats[targetCatId];
  if (!isAlive(s, targetCatId)) return;
  const hit = calculateCatHit(s, targetCatId, raw, config);
  if (targetCatId === 'orange' && raw > 0) s.orangeReductionUsed = true;
  cat.hp = hit.hpAfter;
  cat.shield = hit.shieldAfter;
  cat.alive = cat.hp > 0;
  s.stats.damageTakenRaw += raw;
  s.stats.damageTakenHp += hit.hpLoss;
  s.stats.shieldAbsorbed += hit.shieldAbsorbed;
  emit(s, events, { type: 'CAT_DAMAGED', source: 'boss', turn: s.turn, targetCatId, raw, ...hit });
  if (!cat.alive) emit(s, events, { type: 'CAT_DOWNED', targetCatId, turn: s.turn });
}

/** 测试夹具入口：执行真实受击路径而不推进回合，用于同回合第二次伤害。 */
export function applyBossAttackToCat(state: GameState, targetCatId: CatId, raw: number,
  config: EngineConfig = RUNTIME_BASELINE): CommandResult {
  const error = phaseError(state);
  if (error) return rejected(state, error);
  if (!CAT_IDS.includes(targetCatId) || !isAlive(state, targetCatId)) return rejected(state, ruleError('INVALID_TARGET'));
  if (!Number.isSafeInteger(raw) || raw < 0) throw new RangeError('受击伤害必须为非负整数');
  const s = cloneState(state);
  const events: GameEvent[] = [];
  damageCat(s, targetCatId, raw, events, config);
  if (chooseAlive(s, 'lowest', config.tieOrder) === null) finish(s, 'DEFEAT_WIPE', events);
  return success(s, events);
}

export function createInitialState(seed: number = DEFAULT_SEED, generation = 1,
  config: EngineConfig = RUNTIME_BASELINE): GameState {
  const cats = Object.fromEntries(config.cats.map(cat => [cat.id,
    { id: cat.id, hp: cat.maxHp, shield: 0, alive: true, burning: false }])) as GameState['cats'];
  const s: GameState = { schemaVersion: config.schemaVersion, rulesVersion: config.rulesVersion,
    configSha: CONFIG_SHA256, generation, seed: seed >>> 0, turn: 1, phase: 'END_TURN',
    energy: 0, comboCount: 0, orangeReductionUsed: false, cats,
    boss: { hp: config.boss.maxHp, maxHp: config.boss.maxHp, element: config.boss.element,
      burningTicks: 0, charged: false },
    deck: createCardInstances(config), hand: [], discard: [], resolving: null,
    intent: { turnType: 'normal', label: '普攻', baseDamage: 0, actualDamage: 0, targetCatId: null, revealedAtTurn: 1 },
    rng: { shuffleState: seed >>> 0, damageState: (seed ^ 0xA5A5A5A5) >>> 0 },
    stats: emptyStats(), result: null, endedOnTurn: null, log: [], nextSeq: 1 };
  s.energy = energyForTurn(s, config);
  const events: GameEvent[] = [];
  emit(s, events, { type: 'GAME_STARTED', seed: s.seed, rulesVersion: s.rulesVersion, configSha: s.configSha });
  const shuffled = fisherYates(s.deck, s.rng.shuffleState);
  s.deck = shuffled.cards;
  s.rng.shuffleState = shuffled.state;
  emit(s, events, { type: 'DECK_SHUFFLED', deckCount: s.deck.length });
  drawCards(s, config.hand.openingDraw, events, config);
  s.intent = makeIntent(s, s.turn, config);
  emit(s, events, { type: 'TURN_STARTED', turn: s.turn, energy: s.energy });
  emit(s, events, { type: 'INTENT_REVEALED', turn: s.turn, intent: { ...s.intent } });
  s.phase = 'PLAYER_ACTION';
  s.log.push(...events);
  return s;
}

export function restartGame(prev: GameState, config: EngineConfig = RUNTIME_BASELINE): GameState {
  return createInitialState(DEFAULT_SEED, prev.generation + 1, config);
}

export function playCard(state: GameState, cmd: PlayCardCommand,
  config: EngineConfig = RUNTIME_BASELINE): CommandResult {
  const preview = previewCard(state, cmd.cardId, cmd.targetCatId, config);
  if (!preview.legal) return rejected(state, preview.error);
  const def = getCardDef(cmd.cardId, config)!;
  const s = cloneState(state);
  const events: GameEvent[] = [];
  s.hand.splice(s.hand.indexOf(cmd.cardId), 1);
  s.resolving = cmd.cardId;
  s.energy -= def.cost;
  s.stats.cardsPlayed++;
  s.stats.playedByName[def.id]++;
  const identity = { cardId: cmd.cardId, cardType: def.id, cardName: def.name };
  emit(s, events, { type: 'CARD_PLAYED', ...identity, cost: def.cost, energyAfter: s.energy });
  if (def.category === 'damage') {
    const next = mulberry32Next(s.rng.damageState);
    s.rng.damageState = next.state;
    const pct = pctFromU(next.u, config);
    const dmg = calculateDamage(damageInput(s, def, pct), config);
    const hpBefore = s.boss.hp;
    s.boss.hp = Math.max(0, hpBefore - dmg.total);
    s.comboCount++;
    s.stats.damageDealtToBoss += hpBefore - s.boss.hp;
    s.stats.overkillToBoss += Math.max(0, dmg.total - hpBefore);
    emit(s, events, { type: 'BOSS_DAMAGED', ...identity, pct, elementMult: `${dmg.elemNum}/${dmg.elemDen}`,
      breakdown: dmg, hpBefore, hpAfter: s.boss.hp, comboCountAfter: s.comboCount });
    for (const effect of def.effects) {
      if (effect.type === 'apply_boss_burn' && s.boss.hp > 0) {
        const refreshed = s.boss.burningTicks > 0;
        s.boss.burningTicks = config.burn.ticksPerApplication;
        emit(s, events, { type: 'BURN_APPLIED', ticksAfter: s.boss.burningTicks,
          damagePerTick: config.burn.bossDamagePerTick, refreshed });
      } else if (effect.type === 'draw') drawCards(s, effect.count, events, config);
    }
  } else if (preview.kind === 'shield') {
    s.cats[preview.targetCatId].shield = preview.after;
    s.stats.shieldOverflow += preview.overflow;
    emit(s, events, { type: 'SHIELD_GAINED', targetCatId: preview.targetCatId, requested: preview.gained + preview.overflow,
      before: preview.before, after: preview.after, gained: preview.gained, overflow: preview.overflow });
    if (preview.clearBurnWillTrigger) {
      s.cats[preview.targetCatId].burning = false;
      emit(s, events, { type: 'BURN_CLEARED', targetCatId: preview.targetCatId, by: 'water_veil' });
    }
  } else if (preview.kind === 'heal') {
    s.cats[preview.targetCatId].hp = preview.after;
    s.stats.healingDone += preview.actual;
    s.stats.healingOverflow += preview.overflow;
    emit(s, events, { type: 'HEALED', targetCatId: preview.targetCatId, targetName: preview.targetName,
      base: preview.base, whiteBonus: preview.whiteBonus, before: preview.before,
      after: preview.after, actual: preview.actual, overflow: preview.overflow });
  }
  s.resolving = null;
  s.discard.push(cmd.cardId);
  emit(s, events, { type: 'CARD_DISCARDED', cardId: cmd.cardId, cardType: def.id });
  if (s.boss.hp <= 0) finish(s, 'VICTORY', events);
  return success(s, events);
}

export function endTurn(state: GameState, config: EngineConfig = RUNTIME_BASELINE): CommandResult {
  const error = phaseError(state);
  if (error) return rejected(state, error);
  const s = cloneState(state);
  const events: GameEvent[] = [];
  s.phase = 'END_TURN';
  if (s.boss.burningTicks > 0 && s.boss.hp > 0) {
    const ticksBefore = s.boss.burningTicks;
    const hpBefore = s.boss.hp;
    const damage = config.burn.bossDamagePerTick;
    s.boss.hp = Math.max(0, hpBefore - damage);
    s.boss.burningTicks--;
    const actual = hpBefore - s.boss.hp;
    s.stats.burnDamageDealt += actual;
    s.stats.damageDealtToBoss += actual;
    s.stats.overkillToBoss += Math.max(0, damage - hpBefore);
    emit(s, events, { type: 'BURN_TICK', damage, hpBefore, hpAfter: s.boss.hp,
      ticksBefore, ticksAfter: s.boss.burningTicks });
  }
  if (s.boss.hp <= 0) {
    finish(s, 'VICTORY', events);
    return success(s, events);
  }
  // 仅用于夹具不可达状态；没有猫时不能生成伪造攻击目标。
  if (chooseAlive(s, 'lowest', config.tieOrder) === null) {
    finish(s, 'DEFEAT_WIPE', events);
    return success(s, events);
  }
  const { targetCatId, retargeted } = resolveIntentTarget(s, config);
  if (s.intent.turnType === 'charge') s.boss.charged = true;
  else {
    if (targetCatId !== null) damageCat(s, targetCatId, s.intent.actualDamage, events, config);
    if (s.intent.turnType === 'heavy') s.boss.charged = false;
  }
  emit(s, events, { type: 'BOSS_ACTED', turn: s.turn, turnType: s.intent.turnType,
    label: s.intent.label, rawDamage: s.intent.actualDamage, targetCatId,
    chargedAfter: s.boss.charged, ...(retargeted ? { retargeted: true } : {}) });
  if (chooseAlive(s, 'lowest', config.tieOrder) === null) finish(s, 'DEFEAT_WIPE', events);
  else if (s.turn >= TURN_LIMIT) finish(s, 'DEFEAT_TIMEOUT', events);
  else {
    s.turn++;
    s.energy = energyForTurn(s, config);
    s.comboCount = 0;
    s.orangeReductionUsed = false;
    s.intent = makeIntent(s, s.turn, config);
    emit(s, events, { type: 'TURN_STARTED', turn: s.turn, energy: s.energy });
    emit(s, events, { type: 'INTENT_REVEALED', turn: s.turn, intent: { ...s.intent } });
    drawCards(s, config.hand.drawPerTurnFromTurn2, events, config);
    s.phase = 'PLAYER_ACTION';
  }
  return success(s, events);
}
