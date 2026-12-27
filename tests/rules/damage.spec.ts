import { describe, expect, it } from 'vitest';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { calculateDamage, calculateElementFactor } from '../../src/domain';
import type { DamageInput } from '../../src/domain';

describe('伤害公式与元素矩阵', () => {
  it('[DMG-01/DMG-02/DMG-06/DMG-07] 十四个独立伤害向量精确', () => {
    const vectors: [DamageInput, number, number, number, number][] = [
      [{ base:12, element:'physical', pct:100, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 1,1,12,0],
      [{ base:18, element:'fire', pct:95, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,2,26,0],
      [{ base:18, element:'fire', pct:100, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,2,27,0],
      [{ base:18, element:'fire', pct:105, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,2,28,0],
      [{ base:30, element:'fire', pct:100, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,2,45,0],
      [{ base:40, element:'fire', pct:95, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,2,57,0],
      [{ base:40, element:'fire', pct:100, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,2,60,0],
      [{ base:40, element:'fire', pct:105, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,2,63,0],
      [{ base:10, element:'water', pct:100, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,4,8,0],
      [{ base:1, element:'water', pct:95, bossHpBefore:260, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 3,4,1,0],
      [{ base:12, element:'physical', pct:100, bossHpBefore:130, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 1,1,12,0],
      [{ base:12, element:'physical', pct:100, bossHpBefore:129, bossMaxHp:260, blackAlive:true, damageOrdinal:1 }, 1,1,15,3],
      [{ base:12, element:'physical', pct:100, bossHpBefore:129, bossMaxHp:260, blackAlive:true, damageOrdinal:3 }, 1,1,20,3],
      [{ base:12, element:'physical', pct:100, bossHpBefore:129, bossMaxHp:260, blackAlive:false, damageOrdinal:3 }, 1,1,17,0],
    ];
    const numerators=[1200,5130,5400,5670,9000,11400,12000,12600,3000,285,1200,1200,1200,1200];
    const denominators=[100,200,200,200,200,200,200,200,400,400,100,100,100,100];
    const rounded=[12,26,27,28,45,57,60,63,8,1,12,12,12,12];
    vectors.forEach(([input, num, den, total, black],index) => {
      const result = calculateDamage(Object.freeze(input), RUNTIME_BASELINE);
      expect(result).toEqual({base:input.base,element:input.element,elemNum:num,elemDen:den,pct:input.pct,
        exactNumerator:numerators[index],exactDenominator:denominators[index],roundedBase:rounded[index],
        blackBonus:black,comboBonus:index>=12 ? 5 : 0,total});
    });
    expect(calculateDamage({ base:12, element:'physical', pct:100,
      bossHpBefore:260, bossMaxHp:260, blackAlive:false, damageOrdinal:3 }, RUNTIME_BASELINE).comboBonus).toBe(5);
  });
  it('[DMG-07/DMG-08] 负基础不产生负伤害、公式纯查询且第四张仍只加5', () => {
    const input=Object.freeze({base:-12,element:'physical' as const,pct:100,bossHpBefore:260,bossMaxHp:260,
      blackAlive:false,damageOrdinal:1});
    const first=calculateDamage(input, RUNTIME_BASELINE);
    expect(first.total).toBe(0); expect(first.roundedBase).toBe(0);
    expect(calculateDamage(input, RUNTIME_BASELINE)).toEqual(first);
    expect(input.base).toBe(-12);
    expect(calculateDamage({...input,base:12,damageOrdinal:4}, RUNTIME_BASELINE)).toMatchObject({total:17,comboBonus:5});
  });
  it('[DMG-03] 九格元素三角与物理倍率', () => {
    expect(['fire','wind','water'].map(a => ['fire','wind','water'].map(d =>
      calculateElementFactor(a as 'fire'|'wind'|'water', d as 'fire'|'wind'|'water', RUNTIME_BASELINE)))).toEqual([
      [{numerator:1,denominator:1},{numerator:3,denominator:2},{numerator:3,denominator:4}],
      [{numerator:3,denominator:4},{numerator:1,denominator:1},{numerator:3,denominator:2}],
      [{numerator:3,denominator:2},{numerator:3,denominator:4},{numerator:1,denominator:1}],
    ]);
    expect(calculateElementFactor('physical','wind', RUNTIME_BASELINE)).toEqual({ numerator:1, denominator:1 });
  });
});
