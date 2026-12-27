import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BASELINE_CONFIG, CONFIG_SHA256, RULES_VERSION, DEFAULT_SEED } from '../../src/data/baseline';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { CONFIG_SHA256 as DOMAIN_CONFIG_SHA256 } from '../../src/domain';
import { canonicalJson } from '../../scripts/sim-io';
describe('数据基线一致性', () => {
  it('[ACC-01] 七种十二张、费用合计十六、三猫与 Boss 与能量原值', () => {
    expect(BASELINE_CONFIG.cards).toHaveLength(7);
    expect(BASELINE_CONFIG.cards.reduce((n,c)=>n+c.copies,0)).toBe(12);
    expect(BASELINE_CONFIG.cards.reduce((n,c)=>n+c.copies*c.cost,0)).toBe(16);
    expect(BASELINE_CONFIG.cats.map(c=>c.maxHp)).toEqual([80,60,60]);
    expect(BASELINE_CONFIG.boss.maxHp).toBe(260);
    expect(BASELINE_CONFIG.defaultSeed).toBe(DEFAULT_SEED);
    expect(DEFAULT_SEED).toBe(20261215);
    expect(RULES_VERSION).toBe('1.0.0');
    expect(BASELINE_CONFIG.rulesVersion).toBe(RULES_VERSION);
    expect(BASELINE_CONFIG.energy).toEqual({ perTurn: 3, carryOver: false });
    expect(CONFIG_SHA256).toBe('13fe4c571d92db59076b8fc341be6463505082aeeeb2a6a9922d2791a26699cd');
    expect(BASELINE_CONFIG.healing.autoTarget).toBe('lowest_hp_ratio_alive');
    expect(BASELINE_CONFIG.cards.find(c => c.id === 'healing_purr')!.target).toBe('lowest_hp_ratio_alive_auto');
    expect(BASELINE_CONFIG.cards.find(c => c.id === 'healing_purr')!.healBase).toBe(10);
    expect(BASELINE_CONFIG.simulation.sampleSeeds).toEqual(Array.from({length:20},(_,i)=>10101+i));
    expect(BASELINE_CONFIG.simulation.holdoutSeeds).toEqual(Array.from({length:20},(_,i)=>20201+i));
  });
  it('[ACC-01/ENERGY-10] 配置指纹可按 canonicalJson 独立复算，且与运行引擎常量一致', () => {
    expect(createHash('sha256').update(canonicalJson(BASELINE_CONFIG)).digest('hex')).toBe(CONFIG_SHA256);
    expect(DOMAIN_CONFIG_SHA256).toBe(CONFIG_SHA256);
    expect(CONFIG_SHA256).toBe('13fe4c571d92db59076b8fc341be6463505082aeeeb2a6a9922d2791a26699cd');
  });
  it('[ACC-01] 浏览器运行配置仅移除研究元数据，所有规则与颜色值保持一致', () => {
    const { source, project, baseStats, tuning, simulation, ...rules } = BASELINE_CONFIG;
    expect(RUNTIME_BASELINE).toEqual(rules);
    expect(RUNTIME_BASELINE.intent.targetLockedAtRefresh).toBe(true);
  });
});
