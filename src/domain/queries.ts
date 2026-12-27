import { RUNTIME_BASELINE } from '../data/runtime-baseline';
import { CAT_IDS } from './constants';
import { getCardDef, getCatName } from './cards';
import { calculateDamage } from './damage';
import { catMaxHp, chooseAlive, isAlive, phaseError, ruleError } from './shared';
import type { CardPreview, CatId, DamageCardDef, DamageInput, EngineConfig, GameState,
  IntentPreview, IntentState, LegalAction, RuleError } from './types';

/** 按当前存活猫计量玩家回合开始时的火籽；只读，不调整本回合尚余资源。 */
export function energyForTurn(_state: GameState, config: EngineConfig = RUNTIME_BASELINE): number {
  return config.energy.perTurn;
}

/** 治疗自动目标：按 HP 百分比（失血比例）最低选存活猫；同比例按 tieOrder（橘→黑→白）。 */
export function chooseHealTarget(state: GameState, config: EngineConfig): CatId | null {
  let selected: CatId | null = null;
  let bestHp = 0; let bestMax = 1;
  for (const id of config.healing.tieOrder) {
    if (!isAlive(state, id)) continue;
    const hp = state.cats[id].hp;
    const max = catMaxHp(id, config);
    if (selected === null || hp * bestMax < bestHp * max) {
      selected = id; bestHp = hp; bestMax = max;
    }
  }
  return selected;
}

export function validateCard(state: GameState, cardId: string, targetCatId: CatId | undefined,
  config: EngineConfig): RuleError | undefined {
  const phase = phaseError(state);
  if (phase) return phase;
  const def = getCardDef(cardId, config);
  if (!def) return ruleError('UNKNOWN_CARD');
  if (!state.hand.includes(cardId)) return ruleError('CARD_NOT_IN_HAND');
  if (state.energy < def.cost) return ruleError('INSUFFICIENT_ENERGY');
  if (def.category === 'shield' || def.category === 'heal') {
    // 护盾/治疗都可以由玩家指定目标；不指定时护盾非法、治疗落入默认（伤势比例最重）。
    if (targetCatId !== undefined) {
      if (!CAT_IDS.includes(targetCatId) || !isAlive(state, targetCatId)) return ruleError('INVALID_TARGET');
    } else if (def.category === 'shield') {
      return ruleError('INVALID_TARGET');
    }
    if (def.category === 'heal' && chooseHealTarget(state, config) === null) return ruleError('INVALID_TARGET');
  } else if (targetCatId !== undefined) return ruleError('UNEXPECTED_TARGET');
  return undefined;
}

export function getLegalActions(state: GameState, config: EngineConfig = RUNTIME_BASELINE): LegalAction[] {
  if (phaseError(state)) return [];
  const actions: LegalAction[] = [];
  // 牌表顺序 → 同牌手牌获得顺序 → 目标顺序，保留每一个实例。
  for (const def of config.cards) {
    for (const cardId of state.hand) {
      if (getCardDef(cardId, config)?.id !== def.id) continue;
      if (def.category === 'shield' || def.category === 'heal') {
        for (const targetCatId of config.tieOrder) {
          if (!validateCard(state, cardId, targetCatId, config)) actions.push({ cardId, targetCatId });
        }
      } else if (!validateCard(state, cardId, undefined, config)) actions.push({ cardId });
    }
  }
  return actions;
}

export function makeIntent(state: GameState, turn: number,
  config: EngineConfig = RUNTIME_BASELINE): IntentState {
  const entry = config.boss.cycle[(turn - 1) % config.boss.cycle.length]!;
  if (entry.turnType === 'charge') return { turnType: 'charge', label: entry.label,
    baseDamage: entry.damage, actualDamage: entry.damage, targetCatId: null, revealedAtTurn: turn };
  const heavy = entry.turnType === 'heavy';
  return { turnType: entry.turnType, label: entry.label,
    baseDamage: heavy ? entry.baseDamage : entry.damage,
    actualDamage: heavy ? (state.boss.charged ? entry.chargedDamage : entry.baseDamage) : entry.damage,
    targetCatId: chooseAlive(state, heavy ? 'lowest' : 'highest', config.intent.tieOrder),
    revealedAtTurn: turn };
}

export function resolveIntentTarget(state: GameState, config: EngineConfig): {
  targetCatId: CatId | null; retargeted: boolean;
} {
  if (state.intent.turnType === 'charge') return { targetCatId: null, retargeted: false };
  const locked = state.intent.targetCatId;
  if (locked && isAlive(state, locked)) return { targetCatId: locked, retargeted: false };
  return { targetCatId: chooseAlive(state, state.intent.turnType === 'normal' ? 'highest' : 'lowest',
    config.intent.tieOrder), retargeted: true };
}

/** Boss 实际受击和意图预览使用同一个不封顶/封顶分解。 */
export function calculateCatHit(state: GameState, targetCatId: CatId, raw: number,
  config: EngineConfig = RUNTIME_BASELINE) {
  const cat = state.cats[targetCatId];
  const orangeReduction = isAlive(state, targetCatId) && targetCatId === 'orange'
    && !state.orangeReductionUsed && raw > 0 ? Math.min(config.passives.orange.reduction, raw) : 0;
  const afterReduction = Math.max(0, raw - orangeReduction);
  const shieldAbsorbed = Math.min(cat.shield, afterReduction);
  const hpDamage = afterReduction - shieldAbsorbed;
  const hpLoss = Math.min(cat.hp, hpDamage);
  return { orangeReduction, afterReduction, shieldBefore: cat.shield, shieldAbsorbed,
    shieldAfter: cat.shield - shieldAbsorbed, hpBefore: cat.hp, hpAfter: cat.hp - hpLoss,
    hpLoss, overkill: Math.max(0, hpDamage - cat.hp), downed: hpLoss >= cat.hp };
}

export function previewIntent(state: GameState, config: EngineConfig = RUNTIME_BASELINE): IntentPreview {
  const burnWillDefeatBoss = state.result === null && state.phase !== 'GAME_OVER'
    && state.boss.burningTicks > 0 && state.boss.hp > 0 && state.boss.hp <= config.burn.bossDamagePerTick;
  const inactive = state.result !== null || state.phase === 'GAME_OVER' || state.boss.hp <= 0 || burnWillDefeatBoss;
  const { targetCatId, retargeted } = resolveIntentTarget(state, config);
  const canAct = !inactive && chooseAlive(state, 'lowest', config.tieOrder) !== null
    && (state.intent.turnType === 'charge' || targetCatId !== null);
  const empty: IntentPreview = { turnType: state.intent.turnType, actualDamage: 0,
    targetCatId: null, orangeReduction: 0, afterReduction: 0, predictedShieldAbsorb: 0,
    predictedHpDamage: 0, predictedHpLoss: 0, wouldOverkill: 0, targetWouldDie: false,
    canAct, burnWillDefeatBoss };
  // 终局或燃烧必杀时不承诺 Boss 仍会命中，保留合同字段以供统一渲染。
  if (!canAct || state.intent.turnType === 'charge' || targetCatId === null) return empty;
  const hit = calculateCatHit(state, targetCatId, state.intent.actualDamage, config);
  return { ...empty, actualDamage: state.intent.actualDamage, targetCatId,
    orangeReduction: hit.orangeReduction, afterReduction: hit.afterReduction,
    predictedShieldAbsorb: hit.shieldAbsorbed, predictedHpDamage: hit.hpLoss + hit.overkill,
    predictedHpLoss: hit.hpLoss, wouldOverkill: hit.overkill, targetWouldDie: hit.downed,
    hpBefore: hit.hpBefore, hpAfter: hit.hpAfter, ...(retargeted ? { retargeted: true } : {}) };
}

export function damageInput(state: GameState, def: DamageCardDef, pct: number): DamageInput {
  const conditional = 'conditionalBaseBonus' in def && state.boss.burningTicks > 0 && state.boss.hp > 0
    ? def.conditionalBaseBonus : 0;
  return { base: def.damageBase + conditional, element: def.element, pct,
    bossHpBefore: state.boss.hp, bossMaxHp: state.boss.maxHp,
    blackAlive: isAlive(state, 'black'), damageOrdinal: state.comboCount + 1 };
}

export function previewCard(state: GameState, cardId: string, targetCatId?: CatId,
  config: EngineConfig = RUNTIME_BASELINE): CardPreview {
  const error = validateCard(state, cardId, targetCatId, config);
  if (error) return { legal: false, error };
  const def = getCardDef(cardId, config)!;
  const common = { legal: true as const, cardId, cardType: def.id, cost: def.cost };
  if (def.category === 'damage') {
    const expected = calculateDamage(damageInput(state, def, 100), config);
    const minBreakdown = calculateDamage(damageInput(state, def, config.random.damagePercent.min), config);
    const maxBreakdown = calculateDamage(damageInput(state, def, config.random.damagePercent.max), config);
    const burn = def.effects.find(effect => effect.type === 'apply_boss_burn');
    const draw = def.effects.find(effect => effect.type === 'draw');
    const burnWillApply = !!burn && state.boss.hp - expected.total > 0;
    const conditions = [`对风×${expected.elemNum}/${expected.elemDen}`];
    if (expected.blackBonus) conditions.push(`黑猫+${expected.blackBonus}`);
    if (expected.comboBonus) conditions.push(`连击+${expected.comboBonus}`);
    if (expected.base > def.damageBase) conditions.push(`燃烧基础+${expected.base - def.damageBase}`);
    return { ...common, kind: 'damage', category: 'damage', targetCatId: null,
      base: expected.base, min: minBreakdown.total, max: maxBreakdown.total, expected,
      minBreakdown, maxBreakdown, blackBonus: expected.blackBonus, comboBonus: expected.comboBonus,
      burnWillApply, burnIncrement: burnWillApply
        ? config.burn.bossDamagePerTick * Math.max(0, config.burn.ticksPerApplication - state.boss.burningTicks) : 0,
      drawCount: draw?.count ?? 0, conditions };
  }
  if (def.category === 'shield') {
    const target = targetCatId!;
    const cat = state.cats[target];
    const before = cat.shield;
    const after = Math.min(config.shield.perCatCap, before + def.shieldBase);
    return { ...common, cardType: def.id, kind: 'shield', category: 'shield', targetCatId: target,
      targetName: getCatName(target, config), before, after, gained: after - before,
      overflow: def.shieldBase - (after - before),
      clearBurnWillTrigger: def.effects.some(effect => effect.type === 'clear_cat_burn') && cat.burning };
  }
  const target = targetCatId ?? chooseHealTarget(state, config)!;
  const before = state.cats[target].hp;
  const whiteBonus = isAlive(state, 'white') ? def.whiteBonus : 0;
  const base = def.healBase + whiteBonus;
  const after = Math.min(catMaxHp(target, config), before + base);
  return { ...common, cardType: def.id, kind: 'heal', category: 'heal', targetCatId: target,
    targetName: getCatName(target, config), base, whiteBonus, before, after,
    actual: after - before, overflow: base - (after - before) };
}
