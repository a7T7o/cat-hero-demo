import { describe, expect, it } from 'vitest';
import { BASELINE_CONFIG } from '../../src/data/baseline';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { BALANCE_TAG, EFFECTIVE_CONFIG, TUNING_HISTORY, TUNING_OVERRIDES,
  TUNING_RULES, applyTuningOverrides } from '../../src/data/tuning';
import { createInitialState, playCard } from '../../src/domain';

describe('严格点路径调参', () => {
  it('[SIM-06] 空覆盖保持基线，当前生效配置逐项等于已声明覆盖', () => {
    expect(applyTuningOverrides({})).toEqual(RUNTIME_BASELINE);
    expect(EFFECTIVE_CONFIG).toEqual(applyTuningOverrides(TUNING_OVERRIDES));
    expect(Array.isArray(TUNING_HISTORY)).toBe(true);
    expect(/^(base|r\d+|final)$/.test(BALANCE_TAG)).toBe(true);
    if(BALANCE_TAG==='base') expect(TUNING_OVERRIDES).toEqual({});
    expect(RUNTIME_BASELINE.cards[0].damageBase).toBe(12);
    expect(BASELINE_CONFIG.cards[0].damageBase).toBe(12);
    expect(EFFECTIVE_CONFIG.cards).toHaveLength(7);
    expect(EFFECTIVE_CONFIG.cards.reduce((sum, card) => sum + card.copies, 0)).toBe(12);
  });
  it('[FINAL] 生效配置只覆盖 Boss 血量与普攻两处，7 张 12 张卡牌 100% 保留题面原值', () => {
    expect(TUNING_OVERRIDES).toEqual({
      'boss.maxHp': 290,
      'boss.cycle[0].damage': 68,
    });
    expect(EFFECTIVE_CONFIG).toEqual({
      ...RUNTIME_BASELINE,
      boss: { ...RUNTIME_BASELINE.boss, maxHp: 290, cycle: [
        { ...RUNTIME_BASELINE.boss.cycle[0], damage: 68 },
        RUNTIME_BASELINE.boss.cycle[1],
        RUNTIME_BASELINE.boss.cycle[2],
      ] },
    });
    expect(EFFECTIVE_CONFIG.boss.cycle[2]).toMatchObject({ baseDamage: 30, chargedDamage: 45 });
    expect(EFFECTIVE_CONFIG.rulesVersion).toBe('1.0.0');
    expect(EFFECTIVE_CONFIG.cats.map(cat => cat.maxHp)).toEqual([80, 60, 60]);
    expect(EFFECTIVE_CONFIG.energy).toEqual({ perTurn: 3, carryOver: false });
    expect(EFFECTIVE_CONFIG.cards.map(card => card.cost)).toEqual([1, 1, 2, 1, 1, 1, 3]);
    expect(EFFECTIVE_CONFIG.cards.map(card => card.copies)).toEqual([3, 2, 2, 1, 1, 2, 1]);
    expect(EFFECTIVE_CONFIG.cards).toEqual(RUNTIME_BASELINE.cards);
    expect(createInitialState(20261215, 1, EFFECTIVE_CONFIG)).toMatchObject({
      boss: { hp: 290, maxHp: 290 }, intent: { baseDamage: 68, actualDamage: 68 }, energy: 3,
    });
  });
  it('[TUNING] 覆盖生成独立副本，原题运行时和完整基线仍保留260/20/30/45及原牌值', () => {
    const runtimeBefore = structuredClone(RUNTIME_BASELINE), baselineBefore = structuredClone(BASELINE_CONFIG);
    const tuned = applyTuningOverrides(TUNING_OVERRIDES, RUNTIME_BASELINE);
    expect(tuned).toEqual(EFFECTIVE_CONFIG);
    expect(tuned).not.toBe(RUNTIME_BASELINE);
    expect(tuned.boss).not.toBe(RUNTIME_BASELINE.boss);
    expect(tuned.boss.cycle).not.toBe(RUNTIME_BASELINE.boss.cycle);
    expect(tuned.cards).not.toBe(RUNTIME_BASELINE.cards);
    for (let i = 0; i < tuned.cards.length; i++) expect(tuned.cards[i]).not.toBe(RUNTIME_BASELINE.cards[i]);
    for (const baseline of [RUNTIME_BASELINE, BASELINE_CONFIG]) {
      expect(baseline.boss.maxHp).toBe(260);
      expect(baseline.boss.cycle[0]).toMatchObject({ damage: 20 });
      expect(baseline.boss.cycle[2]).toMatchObject({ baseDamage: 30, chargedDamage: 45 });
      expect(baseline.cards[1]).toMatchObject({ cost: 1, shieldBase: 12 });
      expect(baseline.cards[4]).toMatchObject({ cost: 1, shieldBase: 10 });
      expect(baseline.cards[5]).toMatchObject({ cost: 1, healBase: 10 });
    }
    expect(RUNTIME_BASELINE).toEqual(runtimeBefore);
    expect(BASELINE_CONFIG).toEqual(baselineBefore);
  });
  it('[SIM-06] 白名单范围逐项锁定，只扩展批准的Boss/铁尾/水幕路径', () => {
    expect(TUNING_RULES).toEqual({
      'boss.maxHp': { min: 220, max: 300, step: 5 },
      'boss.cycle[0].damage': { min: 16, max: 70, step: 1 },
      'boss.cycle[2].baseDamage': { min: 30, max: 60, step: 1 },
      'boss.cycle[2].chargedDamage': { min: 38, max: 90, step: 1 },
      'cards[0].damageBase': { min: 9, max: 15, step: 1 },
      'cards[1].shieldBase': { min: 9, max: 30, step: 1 },
      'cards[2].damageBase': { min: 13, max: 23, step: 1 },
      'cards[3].damageBase': { min: 7, max: 13, step: 1 },
      'cards[4].shieldBase': { min: 7, max: 13, step: 1 },
      'cards[4].cost': { min: 0, max: 1, step: 1 },
      'cards[5].healBase': { min: 7, max: 13, step: 1 },
      'cards[6].damageBase': { min: 21, max: 39, step: 1 },
    });
  });
  it('[SIM-06] 允许白名单内值、应用于新副本并可进入引擎', () => {
    const tuned = applyTuningOverrides({ 'boss.maxHp': 275, 'cards[0].damageBase': 14 });
    expect(tuned.boss.maxHp).toBe(275);
    expect(tuned.cards[0].damageBase).toBe(14);
    expect(RUNTIME_BASELINE.boss.maxHp).toBe(260);
    expect(RUNTIME_BASELINE.cards[0].damageBase).toBe(12);
    expect(createInitialState(20261221, 1, tuned).boss.hp).toBe(275);
    const s = createInitialState(20261221, 1, tuned);
    const card = s.hand.find(id => id.startsWith('claw_'))!;
    expect(playCard(s, { type: 'PLAY_CARD', cardId: card }, tuned).ok).toBe(true);
  });
  it('[SIM-06] 所有白名单最小/最大值可用，边界外一格、NaN/Infinity/非数字拒绝', () => {
    for (const [path,{min,max}] of Object.entries(TUNING_RULES)) {
      expect(()=>applyTuningOverrides({[path]:min})).not.toThrow();
      expect(()=>applyTuningOverrides({[path]:max})).not.toThrow();
      for (const invalid of [min-1,max+1,NaN,Infinity,-Infinity,'12',null,undefined,true]) {
        expect(()=>applyTuningOverrides({[path]:invalid})).toThrow();
      }
    }
    for (const path of ['energy.perTurn','energy.maxPerTurn','hand.maxSize','cards[2].effects[0].damagePerTick',
      'burn.bossDamagePerTick','cards[6].conditionalBaseBonus','cards[5].whiteBonus',
      'boss.cycle[1].damage','cards[0].cost','cats[0].maxHp','__proto__.polluted','constructor.prototype.polluted']) {
      expect(()=>applyTuningOverrides({[path]:3})).toThrow();
    }
    expect(applyTuningOverrides({'cards.0.damageBase':13}).cards[0].damageBase).toBe(13);
  });
  it('[SIM-06] 白名单内不可枚举自有键也必须应用，不能静默忽略', () => {
    const overrides = Object.freeze(Object.defineProperty({}, 'boss.maxHp', { value:275 }));
    const config = applyTuningOverrides(overrides);
    expect(config.boss.maxHp).toBe(275);
    expect(createInitialState(20261221, 1, config).boss.hp).toBe(275);
    expect(RUNTIME_BASELINE.boss.maxHp).toBe(260);
  });
  it('[SIM-06] 不可枚举的未知键和非法数值同样拒绝整次覆盖', () => {
    for (const [path, value] of [
      ['boss.hp',250], ['boss.maxHp',223], ['cards[0].damageBase',12.5],
      ['cards[0].damageBase',NaN], ['cards[0].damageBase','12'],
    ] as const) {
      const overrides = Object.freeze(Object.defineProperty({ 'cards[1].shieldBase':13 }, path, { value }));
      expect(() => applyTuningOverrides(overrides)).toThrow();
      expect(RUNTIME_BASELINE.cards[1].shieldBase).toBe(12);
    }
  });
  it('[SIM-06] 完整基线只读传入也能注入运行时类型，不锁死字面数值', () => {
    const config=applyTuningOverrides({'boss.maxHp':280,'boss.cycle[0].damage':23},BASELINE_CONFIG);
    expect(createInitialState(20261221,1,config).intent.actualDamage).toBe(23);
    expect(BASELINE_CONFIG.boss.maxHp).toBe(260);
    expect(BASELINE_CONFIG.boss.cycle[0].damage).toBe(20);
  });
  it('[SIM-06] 未知键、对象型覆盖、非整数和越界/步长值 fail fast', () => {
    for (const overrides of [
      { 'boss.hp': 250 }, { 'cards[0].damageBase': 16 }, { 'boss.maxHp': 223 },
      { 'cards[1].damageBase': 12 }, { 'boss.cycle[0].damage': 24.5 },
      { 'cards[0].damageBase': 12, 'cards.0.damageBase': 13 },
    ]) expect(() => applyTuningOverrides(overrides)).toThrow();
    expect(() => applyTuningOverrides({ cards: { 0: { damageBase: 13 } } })).toThrow();
    const inherited = Object.create({ 'boss.maxHp': 280 }) as Record<string, unknown>;
    expect(() => applyTuningOverrides(inherited)).toThrow();
  });
});
