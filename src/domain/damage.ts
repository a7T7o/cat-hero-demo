import { RUNTIME_BASELINE } from '../data/runtime-baseline';
import type { DamageBreakdown, DamageInput, Element, ElementFactor, EngineConfig } from './types';

export function calculateElementFactor(attacker: Element, defender: Element,
  config: EngineConfig = RUNTIME_BASELINE): ElementFactor {
  if (attacker === 'physical' || attacker === 'natural' || defender === 'physical' || defender === 'natural') {
    return { numerator: 1, denominator: 1 };
  }
  const factor = config.elements.fullTriangleForUnitTests.find(row =>
    row.attacker === attacker && row.defender === defender);
  if (!factor) throw new Error('元素倍率配置缺失');
  return { numerator: factor.numerator, denominator: factor.denominator };
}

export function calculateDamage(input: DamageInput, config: EngineConfig = RUNTIME_BASELINE): DamageBreakdown {
  const { numerator: elemNum, denominator: elemDen } =
    calculateElementFactor(input.element, config.boss.element, config);
  const base = Math.max(0, input.base);
  const exactNumerator = base * elemNum * Math.max(0, input.pct);
  const exactDenominator = elemDen * 100;
  const q = Math.floor(exactNumerator / exactDenominator);
  const r = exactNumerator % exactDenominator;
  const roundedBase = q + (2 * r >= exactDenominator ? 1 : 0);
  // 黑猫被动（对生命低于 50% 的目标伤害 +3）：黑猫存活，且目标受击前生命不足一半；取整后加，不吃倍率与浮动。
  const blackBonus = input.blackAlive && input.bossHpBefore * 2 < input.bossMaxHp ? config.passives.black.bonus : 0;
  const comboBonus = input.damageOrdinal >= config.combo.damageCardThreshold ? config.combo.bonus : 0;
  return { base, element: input.element, elemNum, elemDen, pct: input.pct,
    exactNumerator, exactDenominator, roundedBase, blackBonus, comboBonus,
    total: Math.max(0, roundedBase + blackBonus + comboBonus) };
}
