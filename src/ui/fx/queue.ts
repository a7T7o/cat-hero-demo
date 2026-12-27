// 演出队列：只消费已算好的 GameEvent / GameState；不改规则、不重放引擎。
// 这个模块只定义时长基准与事件→演出步骤映射（纯函数，可单测）；实际播放由 app.ts 的 timeline 驱动。
import type { CatId, GameEvent, GameState } from '../../domain';

export interface StageSpec {
  event: GameEvent;
  /** 表现层用的事件摘要（数字取事件字段，不重算）。 */
  ms: number;
  kind: 'boss_damage' | 'burn_apply' | 'burn_tick' | 'shield' | 'heal' | 'draw' | 'overflow' | 'reshuffle' | 'cat_hit' | 'cat_down' | 'boss_charge' | 'boss_heavy' | 'boss_normal' | 'turn_start' | 'intent' | 'game_end' | 'other';
}

/** 05 §6 时间线基准（正常速度）。减少动态时由 app 层统一归零。 */
export const FX_MS = {
  playDamage: 380,
  playHeavyHit: 520,
  playShield: 260,
  playHeal: 300,
  burnTick: 320,
  bossNormal: 520,
  bossCharge: 560,
  bossHeavy: 760,
  catDown: 420,
  turnStart: 480,
  intentReveal: 160,
  endTurnBudgetMin: 1200,
  endTurnBudgetMax: 2000,
} as const;

/** 单张牌演出的总时长（05 §6.1：普通命中 ≤450ms；终结/喵神 ≤900ms）。 */
export function playDurationMs(cardTypeId: string, comboBonus: number): number {
  if (cardTypeId === 'miao_descend') return 620;
  if (comboBonus > 0) return 450;
  return 380;
}

/** 结束回合演出的预算时长（05 §6.4：1.2–2.0s）。 */
export function endTurnDurationMs(hasBurn: boolean, bossType: 'normal' | 'charge' | 'heavy', hasDown: boolean): number {
  let ms = 0;
  if (hasBurn) ms += FX_MS.burnTick;
  ms += bossType === 'heavy' ? FX_MS.bossHeavy : bossType === 'charge' ? FX_MS.bossCharge : FX_MS.bossNormal;
  if (hasDown) ms += FX_MS.catDown;
  ms += FX_MS.turnStart;
  return Math.min(FX_MS.endTurnBudgetMax, Math.max(FX_MS.endTurnBudgetMin, ms));
}

/**
 * 把 endTurn 的事件流切成顺序阶段：燃烧 → Boss 行动 → 终局 → 换响（含意图/抽牌）。
 * 不改变事件顺序，只做分组与耗时标注。
 */
export function endTurnStages(events: GameEvent[]): StageSpec[] {
  const out: StageSpec[] = [];
  let ended = false;
  for (const ev of events) {
    let spec: StageSpec | null = null;
    switch (ev.type) {
      case 'BURN_TICK': spec = { event: ev, ms: FX_MS.burnTick, kind: 'burn_tick' }; break;
      case 'CAT_DAMAGED': spec = { event: ev, ms: 0, kind: 'cat_hit' }; break;
      case 'CAT_DOWNED': spec = { event: ev, ms: FX_MS.catDown, kind: 'cat_down' }; break;
      case 'BOSS_ACTED':
        spec = { event: ev, ms: ev.turnType === 'heavy' ? FX_MS.bossHeavy : ev.turnType === 'charge' ? FX_MS.bossCharge : FX_MS.bossNormal,
          kind: ev.turnType === 'heavy' ? 'boss_heavy' : ev.turnType === 'charge' ? 'boss_charge' : 'boss_normal' };
        break;
      case 'GAME_ENDED': ended = true; spec = { event: ev, ms: 0, kind: 'game_end' }; break;
      case 'TURN_STARTED': spec = { event: ev, ms: FX_MS.turnStart, kind: 'turn_start' }; break;
      case 'INTENT_REVEALED': spec = { event: ev, ms: FX_MS.intentReveal, kind: 'intent' }; break;
      case 'CARD_DRAWN': spec = { event: ev, ms: 0, kind: 'draw' }; break;
      case 'CARD_OVERFLOWED': spec = { event: ev, ms: 0, kind: 'overflow' }; break;
      case 'DECK_RESHUFFLED': spec = { event: ev, ms: 0, kind: 'reshuffle' }; break;
      default: break;
    }
    if (spec) out.push(spec);
  }
  if (ended) return out.filter(s => s.kind === 'burn_tick' || s.kind === 'cat_hit' || s.kind === 'cat_down' || s.kind === 'boss_charge' || s.kind === 'boss_heavy' || s.kind === 'boss_normal' || s.kind === 'game_end');
  return out;
}

/** 单张牌事件中的“可见事件”（浮字/字幕取这些事件的字段）。 */
export function playVisibleEvents(events: GameEvent[]): GameEvent[] {
  return events.filter(ev => ['BOSS_DAMAGED', 'BURN_APPLIED', 'SHIELD_GAINED', 'BURN_CLEARED', 'HEALED', 'CARD_DRAWN', 'CARD_OVERFLOWED', 'GAME_ENDED'].includes(ev.type));
}

/** 从 BOSS_DAMAGED 事件取字幕/浮字用的数字（不重算）。 */
export function damageNumber(ev: Extract<GameEvent, { type: 'BOSS_DAMAGED' }>): number {
  return ev.hpBefore - ev.hpAfter;
}

export function catHitNumber(ev: Extract<GameEvent, { type: 'CAT_DAMAGED' }>): number {
  return ev.hpLoss;
}

export function burnTickNumber(ev: Extract<GameEvent, { type: 'BURN_TICK' }>): number {
  return ev.hpBefore - ev.hpAfter;
}

/** 只用事件字段把 display 回退到“这一阶段之前”的样子（不改规则）。 */
export function revertForStage(display: GameState, spec: StageSpec): void {
  const ev = spec.event;
  if (ev.type === 'BURN_TICK') {
    display.boss.hp = ev.hpBefore;
    display.boss.burningTicks = ev.ticksBefore;
  } else if (ev.type === 'CAT_DAMAGED') {
    const c = display.cats[ev.targetCatId as CatId];
    c.hp = ev.hpBefore;
    c.shield = ev.shieldBefore;
    c.alive = ev.hpBefore > 0;
  } else if (ev.type === 'BOSS_ACTED' && ev.turnType === 'charge') {
    display.boss.charged = false;
  } else if (ev.type === 'TURN_STARTED') {
    display.turn = ev.turn;
    display.energy = ev.energy;
  } else if (ev.type === 'INTENT_REVEALED') {
    display.intent = { ...ev.intent };
  }
}
