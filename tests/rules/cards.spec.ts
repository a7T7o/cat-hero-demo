import { describe, expect, it } from 'vitest';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { createCardInstances, getCardDef, getCardType, playCard, previewCard } from '../../src/domain';
import type { CatId } from '../../src/domain';
import { accepted, eventOf, fixture, putInHand, setCat } from '../fixtures/state';

const cmd = (cardId: string, targetCatId?: CatId) => ({ type: 'PLAY_CARD' as const, cardId, targetCatId });

describe('七牌与实体', () => {
  it('[CARD-01] 爪击目标固定 Boss、消耗一次费用与伤害流', () => {
    const s = fixture();
    const result = accepted(playCard(s, cmd('claw_3'), RUNTIME_BASELINE));
    expect(result.state.energy).toBe(2);
    expect(result.state.boss.hp).toBe(248);
    expect(result.state.comboCount).toBe(1);
    expect(eventOf(result.events, 'BOSS_DAMAGED')).toMatchObject({ pct: 101, breakdown: { base: 12, total: 12 } });
    expect(result.events.map(event => event.type)).toEqual(['CARD_PLAYED', 'BOSS_DAMAGED', 'CARD_DISCARDED']);
    expect(s.boss.hp).toBe(260);
  });
  it.each([[0,12,12,0], [20,30,10,2], [30,30,0,12]])(
    '[CARD-02] 铁尾盾 %i → %i，实际 %i，溢出 %i', (before, after, gained, overflow) => {
      const s = fixture(); s.cats.white.shield = before!;
      const result = accepted(playCard(s, cmd('tail_guard_2', 'white'), RUNTIME_BASELINE));
      expect(result.state.cats.white.shield).toBe(after);
      expect(result.state.boss.hp).toBe(260);
      expect(result.state.comboCount).toBe(0);
      expect(result.state.rng).toEqual(s.rng);
      expect(result.state.stats.shieldOverflow).toBe(overflow);
      expect(eventOf(result.events, 'SHIELD_GAINED')).toMatchObject({ before, after, gained, overflow, requested:12 });
    });
  it('[CARD-03] 火焰爪伤害后附着、刷新，不叠层', () => {
    const s = fixture(); s.boss.burningTicks = 1;
    const result = accepted(playCard(s, cmd('fire_claw_1'), RUNTIME_BASELINE));
    expect(result.state.energy).toBe(1);
    expect(result.state.boss.hp).toBe(233);
    expect(result.state.boss.burningTicks).toBe(2);
    expect(eventOf(result.events, 'BURN_APPLIED')).toMatchObject({ ticksAfter:2, damagePerTick:3, refreshed:true });
    expect(result.events.map(event => event.type)).toEqual(['CARD_PLAYED', 'BOSS_DAMAGED', 'BURN_APPLIED', 'CARD_DISCARDED']);
  });
  it('[CARD-03/TURN-05] 火焰爪直接击杀不附着，过量不计实际伤害', () => {
    const s = fixture(); s.boss.hp = 5;
    const result = accepted(playCard(s, cmd('fire_claw_1'), RUNTIME_BASELINE));
    expect(result.state.boss.hp).toBe(0);
    expect(result.state.result).toBe('VICTORY');
    expect(result.state.comboCount).toBe(1);
    expect(result.state.stats).toMatchObject({ damageDealtToBoss:5, overkillToBoss:25, cardsPlayed:1 });
    expect(result.events.some(event => event.type === 'BURN_APPLIED')).toBe(false);
    expect(result.events.at(-1)?.type).toBe('GAME_ENDED');
    expect(result.state.resolving).toBe(null);
    expect(result.state.discard).toContain('fire_claw_1');
  });
  it('[CARD-04] 风刃固定风、直接伤害后立即抽一，计数一次', () => {
    const s = putInHand(fixture(), 'wind_blade_1');
    const result = accepted(playCard(s, cmd('wind_blade_1'), RUNTIME_BASELINE));
    expect(result.state.energy).toBe(2);
    expect(result.state.boss.hp).toBe(250);
    expect(result.state.comboCount).toBe(1);
    expect(result.events.map(event => event.type)).toEqual(['CARD_PLAYED','BOSS_DAMAGED','CARD_DRAWN','CARD_DISCARDED']);
    expect(result.state.hand.at(-1)).toBe('fire_claw_2');
  });
  it.each([false, true])('[CARD-05] 水幕纯加盾，猫燃烧=%s 时按需净化', burning => {
    const s = fixture(); s.cats.black.shield = 25; s.cats.black.burning = burning;
    s.boss.burningTicks = 2;
    const result = accepted(playCard(s, cmd('water_veil_1', 'black'), RUNTIME_BASELINE));
    expect(result.state.cats.black).toMatchObject({ hp:60, shield:30, burning:false });
    expect(result.state.boss).toEqual(s.boss);
    expect(result.state.comboCount).toBe(0);
    expect(result.state.rng).toEqual(s.rng);
    expect(result.state.stats.shieldOverflow).toBe(5);
    expect(result.events.some(event => event.type === 'BURN_CLEARED')).toBe(burning);
    expect(eventOf(result.events, 'SHIELD_GAINED')).toMatchObject({ requested:10, gained:5, overflow:5 });
  });
  it.each([
    [[80,50,60], 'black',12,60,10,2], [[80,60,60], 'orange',12,80,0,12],
    [[40,60,60], 'orange',12,52,12,0], [[80,30,0], 'black',10,40,10,0],
    [[80,60,55], 'white',12,60,5,7], [[0,60,60], 'black',12,60,0,12],
    [[30,30,30], 'orange',12,42,12,0],
  ] as const)('[CARD-06/PAS-03] 自动治疗向量 %j', (hps, target, base, after, actual, overflow) => {
    const s = putInHand(fixture(), 'healing_purr_1');
    (['orange','black','white'] as const).forEach((id, i) => setCat(s, id, { hp:hps[i]! }));
    const result = accepted(playCard(s, cmd('healing_purr_1'), RUNTIME_BASELINE));
    expect(eventOf(result.events, 'HEALED')).toMatchObject({ targetCatId:target, base, after, actual, overflow });
    expect(result.state.energy).toBe(2);
    expect(result.state.cats[target].hp).toBe(after);
    expect(result.state.stats).toMatchObject({ healingDone:actual, healingOverflow:overflow });
    expect(result.state.rng).toEqual(s.rng);
    expect(result.state.comboCount).toBe(0);
  });
  it.each([[0,30,45], [1,40,61], [2,40,61]])('[CARD-07/DMG-05] 喵神：ticks=%i 基础=%i，真实101%%=%i',
    (ticks, base, total) => {
      const s = putInHand(fixture(), 'miao_descend_1'); s.boss.burningTicks = ticks!;
      const result = accepted(playCard(s, cmd('miao_descend_1'), RUNTIME_BASELINE));
      expect(result.state.energy).toBe(0);
      expect(result.state.boss.burningTicks).toBe(ticks);
      expect(eventOf(result.events, 'BOSS_DAMAGED').breakdown).toMatchObject({ base, total });
    });
  it('[CARD-08] 所有十二张实例均映射唯一且能打出、进弃牌', () => {
    const ids = createCardInstances(RUNTIME_BASELINE);
    expect(ids).toEqual(['claw_1','claw_2','claw_3','tail_guard_1','tail_guard_2','fire_claw_1',
      'fire_claw_2','wind_blade_1','water_veil_1','healing_purr_1','healing_purr_2','miao_descend_1']);
    for (const id of ids) {
      const s = putInHand(fixture(), id);
      const def = getCardDef(id, RUNTIME_BASELINE)!;
      const result = accepted(playCard(s, cmd(id, def.category === 'shield' ? 'white' : undefined), RUNTIME_BASELINE));
      expect(result.state.discard).toContain(id);
      expect(result.state.resolving).toBe(null);
      expect(result.state.stats.playedByName[def.id]).toBe(1);
      expect(getCardType(id, RUNTIME_BASELINE)).toBe(def.id);
    }
    for (const id of ['claw','claw_0','claw_01','claw_4','fake_1','claw_1_suffix','claw_1.5']) {
      expect(getCardDef(id, RUNTIME_BASELINE)).toBeUndefined();
    }
  });
  it('[CARD-08/CMD-01] 类型查询拒绝不存在的份数与非规范实例', () => {
    for (const id of ['claw_4','tail_guard_3','fire_claw_3','wind_blade_2','water_veil_2',
      'healing_purr_3','miao_descend_2','claw_9007199254740992','claw_1\n','claw_1\r\n',
      'claw','claw_0','claw_01','fake_1','claw_1_suffix','claw_1.5']) {
      expect(getCardType(id, RUNTIME_BASELINE), id).toBeUndefined();
      expect(getCardDef(id, RUNTIME_BASELINE), id).toBeUndefined();
    }
  });
  it('[CARD-08/R-01] 仅一猫存活仍可打所有七牌，不缩牌库', () => {
    for (const id of ['claw_1','tail_guard_1','fire_claw_1','wind_blade_1','water_veil_1','healing_purr_1','miao_descend_1']) {
      const s = putInHand(fixture(), id); setCat(s,'black',{hp:0}); setCat(s,'white',{hp:0});
      const preview = previewCard(s,id,getCardDef(id, RUNTIME_BASELINE)!.category === 'shield' ? 'orange' : undefined, RUNTIME_BASELINE);
      expect(preview.legal).toBe(true);
      const result = accepted(playCard(s,cmd(id,getCardDef(id, RUNTIME_BASELINE)!.category === 'shield' ? 'orange' : undefined), RUNTIME_BASELINE));
      expect(result.state.deck.length+result.state.hand.length+result.state.discard.length).toBe(12);
    }
  });
});
