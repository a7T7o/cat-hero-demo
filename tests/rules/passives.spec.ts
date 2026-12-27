import { describe, expect, it } from 'vitest';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { applyBossAttackToCat, endTurn, playCard } from '../../src/domain';
import { accepted, eventOf, fixture, putInHand, setCat } from '../fixtures/state';

describe('存活条件与被动真实路径', () => {
  it('[PAS-01] 同回合真实两击：首击20→18，第二击20不减，再下一回合重置', () => {
    const s=fixture();
    const one=accepted(applyBossAttackToCat(s,'orange',20, RUNTIME_BASELINE));
    expect(one.state.cats.orange.hp).toBe(62);
    expect(one.state.orangeReductionUsed).toBe(true);
    expect(eventOf(one.events,'CAT_DAMAGED')).toMatchObject({raw:20,orangeReduction:2,hpLoss:18});
    const two=accepted(applyBossAttackToCat(one.state,'orange',20, RUNTIME_BASELINE));
    expect(two.state.cats.orange.hp).toBe(42);
    expect(eventOf(two.events,'CAT_DAMAGED').orangeReduction).toBe(0);
    const next=accepted(endTurn(two.state, RUNTIME_BASELINE)); // Boss 本轮第三击不减，下一回合标记才重置。
    expect(next.state.orangeReductionUsed).toBe(false);
    expect(next.state.cats.orange.hp).toBe(22);
    const three=accepted(applyBossAttackToCat(next.state,'orange',20, RUNTIME_BASELINE));
    expect(three.state.cats.orange.hp).toBe(4);
    expect(eventOf(three.events,'CAT_DAMAGED').orangeReduction).toBe(2);
    expect(s.cats.orange.hp).toBe(80);
  });
  it.each([[5,0,13],[12,0,6],[30,12,0]])('[PAS-01] 先减伤再盾：盾%i→%i，HP损失%i',
    (shield,after,hpLoss) => {
      const s=fixture(); s.cats.orange.shield=shield;
      const result=accepted(applyBossAttackToCat(s,'orange',20, RUNTIME_BASELINE));
      expect(result.state.cats.orange).toMatchObject({hp:80-hpLoss,shield:after});
      expect(result.state.orangeReductionUsed).toBe(true);
      expect(eventOf(result.events,'CAT_DAMAGED')).toMatchObject({orangeReduction:2,afterReduction:18,hpLoss});
    });
  it('[PAS-01] 盾全吸收也消耗标记，第二击盾12只吸12再扣8', () => {
    const s=fixture(); s.cats.orange.shield=30;
    const one=accepted(applyBossAttackToCat(s,'orange',20, RUNTIME_BASELINE));
    const two=accepted(applyBossAttackToCat(one.state,'orange',20, RUNTIME_BASELINE));
    expect(two.state.cats.orange).toMatchObject({hp:72,shield:0});
    expect(eventOf(two.events,'CAT_DAMAGED')).toMatchObject({orangeReduction:0,shieldAbsorbed:12,hpLoss:8});
    expect(two.state.stats).toMatchObject({damageTakenRaw:40,damageTakenHp:8,shieldAbsorbed:30});
  });
  it('[PAS-01] raw0 不触发、不消耗；阵亡橘被拒，黑猫无减伤', () => {
    const s=fixture();
    const zero=accepted(applyBossAttackToCat(s,'orange',0, RUNTIME_BASELINE));
    expect(zero.state.orangeReductionUsed).toBe(false);
    const black=accepted(applyBossAttackToCat(s,'black',20, RUNTIME_BASELINE));
    expect(black.state.cats.black.hp).toBe(40);
    expect(eventOf(black.events,'CAT_DAMAGED').orangeReduction).toBe(0);
    setCat(s,'orange',{hp:0});
    const rejected=applyBossAttackToCat(s,'orange',20, RUNTIME_BASELINE);
    expect(rejected.ok).toBe(false); expect(rejected.state).toBe(s);
  });
  it.each([[130,true,12],[129,true,15],[129,false,12]] as const)(
    '[PAS-02/DMG-02] 受击前HP%i 黑猫存活%s 爪击最终%i', (hp,alive,damage) => {
      const s=fixture(); s.boss.hp=hp; if (!alive) setCat(s,'black',{hp:0});
      const result=accepted(playCard(s,{type:'PLAY_CARD',cardId:'claw_3'}, RUNTIME_BASELINE));
      expect(eventOf(result.events,'BOSS_DAMAGED').breakdown.total).toBe(damage);
    });
  it('[PAS-04/DMG-06] 伤害→盾→伤害→伤害，只第三张伤害加5；第4张仍只加5', () => {
    let s=putInHand(fixture(),'claw_1','claw_2','claw_3','wind_blade_1');
    s.energy=20; s.rng.damageState=6281; // 固定种子前四次伤害 pct 均100。
    const totals:number[]=[];
    for (const [cardId,targetCatId] of [['claw_1',undefined],['tail_guard_2','white'],['claw_2',undefined],
      ['claw_3',undefined],['wind_blade_1',undefined]] as const) {
      const result=accepted(playCard(s,{type:'PLAY_CARD',cardId,targetCatId}, RUNTIME_BASELINE)); s=result.state;
      const dmg=result.events.find(event=>event.type==='BOSS_DAMAGED');
      if (dmg) totals.push(dmg.breakdown.total);
    }
    expect(totals).toEqual([12,12,17,15]);
    expect(totals.slice(0,3).reduce((a,b)=>a+b,0)).toBe(41);
    expect(s.comboCount).toBe(4);
    expect(accepted(endTurn(s, RUNTIME_BASELINE)).state.comboCount).toBe(0);
  });
  it('[PAS-04] 黑猫+连击在取整后各加一次，喵神燃烧基础先乘倍率', () => {
    const s=putInHand(fixture(),'miao_descend_1'); s.rng.damageState=6281;
    s.boss.hp=129; s.boss.burningTicks=1; s.comboCount=2;
    const result=accepted(playCard(s,{type:'PLAY_CARD',cardId:'miao_descend_1'}, RUNTIME_BASELINE));
    expect(eventOf(result.events,'BOSS_DAMAGED').breakdown).toMatchObject({base:40,roundedBase:60,blackBonus:3,comboBonus:5,total:68});
  });
});
