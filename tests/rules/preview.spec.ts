import { describe, expect, it } from 'vitest';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { calculateDamage, endTurn, getLegalActions, makeIntent, playCard, previewCard, previewIntent } from '../../src/domain';
import { accepted, deepFreeze, eventOf, fixture, putInHand, setCat } from '../fixtures/state';

describe('预览与真实结算对账', () => {
  it('[PRV-01] 默认普攻和蓄力字段完整，零RNG', () => {
    const s=deepFreeze(fixture()); const before=structuredClone(s);
    expect(previewIntent(s, RUNTIME_BASELINE)).toEqual({turnType:'normal',actualDamage:20,targetCatId:'orange',orangeReduction:2,
      afterReduction:18,predictedShieldAbsorb:0,predictedHpDamage:18,predictedHpLoss:18,wouldOverkill:0,
      targetWouldDie:false,hpBefore:80,hpAfter:62,canAct:true,burnWillDefeatBoss:false});
    const charge=accepted(endTurn(s, RUNTIME_BASELINE)).state;
    expect(previewIntent(charge, RUNTIME_BASELINE)).toEqual({turnType:'charge',actualDamage:0,targetCatId:null,orangeReduction:0,
      afterReduction:0,predictedShieldAbsorb:0,predictedHpDamage:0,predictedHpLoss:0,wouldOverkill:0,
      targetWouldDie:false,canAct:true,burnWillDefeatBoss:false});
    expect(s).toEqual(before);
  });
  it.each([
    ['black',15,0,45,15,30,0], ['black',10,20,25,10,15,0], ['orange',10,0,43,10,33,2],
  ] as const)('[PRV-01] 重击夹具%s hp%i shield%i 的未封顶/实际损失',
    (target,hp,shield,hpDamage,hpLoss,overkill,reduction) => {
      const s=fixture(); s.turn=3; s.boss.charged=true; setCat(s,target,{hp,shield});
      s.intent=makeIntent(s,3, RUNTIME_BASELINE);
      const preview=previewIntent(s, RUNTIME_BASELINE);
      expect(preview).toMatchObject({actualDamage:45,targetCatId:target,predictedHpDamage:hpDamage,
        predictedHpLoss:hpLoss,wouldOverkill:overkill,orangeReduction:reduction,targetWouldDie:true});
      const result=accepted(endTurn(s, RUNTIME_BASELINE));
      expect(eventOf(result.events,'CAT_DAMAGED')).toMatchObject({hpLoss,overkill,orangeReduction:reduction});
    });
  it('[PRV-02] 多组血量/盾/减伤标记扫描，预览严格等于实际CAT_DAMAGED', () => {
    for (const turn of [1,2,3,10]) for (const hp of [1,10,15,40,60]) for (const shield of [0,5,12,20,30]) {
      const s=fixture(); s.turn=turn; s.boss.charged=true; setCat(s,'orange',{hp,shield});
      s.intent=makeIntent(s,turn, RUNTIME_BASELINE); s.orangeReductionUsed=hp%2===0;
      const before=structuredClone(s); const p=previewIntent(deepFreeze(s), RUNTIME_BASELINE);
      const result=accepted(endTurn(s, RUNTIME_BASELINE));
      expect(s).toEqual(before);
      if (s.intent.turnType==='charge') { expect(result.events.some(e=>e.type==='CAT_DAMAGED')).toBe(false); continue; }
      const e=eventOf(result.events,'CAT_DAMAGED');
      expect(e.targetCatId).toBe(p.targetCatId);
      expect(e.shieldAbsorbed).toBe(p.predictedShieldAbsorb);
      expect(e.hpLoss).toBe(p.predictedHpLoss);
      expect(e.hpLoss+e.overkill).toBe(p.predictedHpDamage);
      expect(e.overkill).toBe(p.wouldOverkill);
      expect(e.downed).toBe(p.targetWouldDie);
    }
  });
  it('[PRV-02] 终局/燃烧必杀明确不会再行动，不宣告预计猫死亡', () => {
    const burn=fixture(); burn.boss.hp=2; burn.boss.burningTicks=2;
    expect(previewIntent(burn, RUNTIME_BASELINE)).toMatchObject({canAct:false,burnWillDefeatBoss:true,predictedHpLoss:0,targetWouldDie:false,targetCatId:null});
    const result=accepted(endTurn(burn, RUNTIME_BASELINE));
    expect(result.events.map(event=>event.type)).toEqual(['BURN_TICK','GAME_ENDED']);
    expect(previewIntent(result.state, RUNTIME_BASELINE)).toMatchObject({canAct:false,burnWillDefeatBoss:false,actualDamage:0,targetCatId:null});
    const noCats=fixture();
    for (const id of ['orange','black','white'] as const) setCat(noCats,id,{hp:0});
    noCats.intent=makeIntent(noCats,2, RUNTIME_BASELINE);
    expect(previewIntent(noCats, RUNTIME_BASELINE)).toMatchObject({canAct:false,targetWouldDie:false});
  });
  it('[PRV-03] 伤害端点、expected对象与条件基础/加值', () => {
    const s=fixture();
    expect(previewCard(s,'fire_claw_1', undefined, RUNTIME_BASELINE)).toMatchObject({legal:true,kind:'damage',min:26,max:28,
      expected:{total:27},burnWillApply:true,burnIncrement:6,drawCount:0});
    expect(previewCard(s,'claw_3', undefined, RUNTIME_BASELINE)).toMatchObject({min:11,max:13,expected:{total:12}});
    s.comboCount=2;
    expect(previewCard(s,'claw_3', undefined, RUNTIME_BASELINE)).toMatchObject({min:16,max:18,expected:{total:17},comboBonus:5});
    s.comboCount=0; s.boss.hp=129;
    expect(previewCard(s,'fire_claw_1', undefined, RUNTIME_BASELINE)).toMatchObject({min:29,max:31,expected:{total:30},blackBonus:3});
    s.boss.hp=260; s.boss.burningTicks=1; putInHand(s,'miao_descend_1');
    expect(previewCard(s,'miao_descend_1', undefined, RUNTIME_BASELINE)).toMatchObject({base:40,min:57,max:63,expected:{total:60},
      burnWillApply:false,burnIncrement:0,drawCount:0});
  });
  it('[PRV-03] 每一张合法伤害牌区间来自正式公式，并包含真实pct结算', () => {
    for (let seed=10101;seed<=10110;seed++) {
      const s=fixture(seed); s.boss.hp=129; s.comboCount=2; s.boss.burningTicks=1;
      for (const action of getLegalActions(s, RUNTIME_BASELINE)) {
        const p=previewCard(s,action.cardId,action.targetCatId, RUNTIME_BASELINE);
        if (!p.legal || p.kind!=='damage') continue;
        expect(p.min).toBe(calculateDamage({base:p.base,element:p.expected.element,pct:95,
          bossHpBefore:129,bossMaxHp:260,blackAlive:true,damageOrdinal:3}, RUNTIME_BASELINE).total);
        expect(p.max).toBe(calculateDamage({base:p.base,element:p.expected.element,pct:105,
          bossHpBefore:129,bossMaxHp:260,blackAlive:true,damageOrdinal:3}, RUNTIME_BASELINE).total);
        const result=accepted(playCard(s,{type:'PLAY_CARD',...action}, RUNTIME_BASELINE));
        const total=eventOf(result.events,'BOSS_DAMAGED').breakdown.total;
        expect(total).toBeGreaterThanOrEqual(p.min); expect(total).toBeLessThanOrEqual(p.max);
      }
    }
  });
  it('[PRV-04] 支援预览与真实用相同数字，预览不改变状态', () => {
    const s=putInHand(fixture(),'healing_purr_1'); s.cats.black.shield=20; s.cats.black.hp=50;
    const before=structuredClone(s);
    expect(previewCard(deepFreeze(s),'tail_guard_2','black', RUNTIME_BASELINE)).toMatchObject({kind:'shield',targetCatId:'black',
      before:20,after:30,gained:10,overflow:2,clearBurnWillTrigger:false});
    expect(previewCard(s,'healing_purr_1', undefined, RUNTIME_BASELINE)).toMatchObject({kind:'heal',targetCatId:'black',base:12,
      whiteBonus:2,before:50,after:60,actual:10,overflow:2});
    const shield=accepted(playCard(s,{type:'PLAY_CARD',cardId:'tail_guard_2',targetCatId:'black'}, RUNTIME_BASELINE));
    expect(eventOf(shield.events,'SHIELD_GAINED')).toMatchObject({before:20,after:30,gained:10,overflow:2});
    const heal=accepted(playCard(s,{type:'PLAY_CARD',cardId:'healing_purr_1'}, RUNTIME_BASELINE));
    expect(eventOf(heal.events,'HEALED')).toMatchObject({base:12,whiteBonus:2,before:50,after:60,actual:10,overflow:2});
    expect(s).toEqual(before);
  });
  it('[PRV-04] 风刃/火焰/水幕可选字段始终存在且含义正确', () => {
    const s=putInHand(fixture(),'wind_blade_1');
    expect(previewCard(s,'wind_blade_1', undefined, RUNTIME_BASELINE)).toMatchObject({drawCount:1,burnWillApply:false,burnIncrement:0});
    s.boss.burningTicks=1;
    expect(previewCard(s,'fire_claw_1', undefined, RUNTIME_BASELINE)).toMatchObject({burnIncrement:3});
    s.boss.hp=1;
    expect(previewCard(s,'fire_claw_1', undefined, RUNTIME_BASELINE)).toMatchObject({burnWillApply:false,burnIncrement:0});
    s.cats.white.burning=true;
    expect(previewCard(s,'water_veil_1','white', RUNTIME_BASELINE)).toMatchObject({clearBurnWillTrigger:true});
  });
});
