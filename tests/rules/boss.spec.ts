import { describe, expect, it } from 'vitest';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { endTurn, makeIntent, playCard, previewIntent } from '../../src/domain';
import { accepted, eventOf, fixture, putInHand, setCat } from '../fixtures/state';

describe('Boss 意图锁定与动作', () => {
  it('[BOSS-01/BOSS-04] T1–10 三循环与蓄力/回退数值', () => {
    const s=fixture();
    const entries=[];
    for (let turn=1;turn<=10;turn++) {
      s.boss.charged=turn%3===0;
      const intent=makeIntent(s,turn, RUNTIME_BASELINE);
      entries.push([intent.turnType,intent.label,intent.baseDamage,intent.actualDamage,intent.revealedAtTurn]);
    }
    expect(entries).toEqual([
      ['normal','普攻',20,20,1],['charge','蓄力',0,0,2],['heavy','重击',30,45,3],
      ['normal','普攻',20,20,4],['charge','蓄力',0,0,5],['heavy','重击',30,45,6],
      ['normal','普攻',20,20,7],['charge','蓄力',0,0,8],['heavy','重击',30,45,9],
      ['normal','普攻',20,20,10],
    ]);
    s.boss.charged=false;
    expect(makeIntent(s,3, RUNTIME_BASELINE)).toMatchObject({baseDamage:30,actualDamage:30});
    let run=accepted(endTurn(fixture(), RUNTIME_BASELINE)).state;
    expect(run.boss.charged).toBe(false);
    const charge=accepted(endTurn(run, RUNTIME_BASELINE)); run=charge.state;
    expect(charge.events.some(event=>event.type==='CAT_DAMAGED')).toBe(false);
    expect(eventOf(charge.events,'BOSS_ACTED')).toMatchObject({turnType:'charge',targetCatId:null,rawDamage:0,chargedAfter:true});
    expect(run.boss.charged).toBe(true);
    expect(run.intent).toMatchObject({turnType:'heavy',actualDamage:45});
    const heavy=accepted(endTurn(run, RUNTIME_BASELINE));
    expect(heavy.state.boss.charged).toBe(false);
    expect(eventOf(heavy.events,'BOSS_ACTED')).toMatchObject({rawDamage:45,chargedAfter:false});
  });
  it('[BOSS-02] 绝对血量高低/平手固定橘黑白，不含盾、不选阵亡', () => {
    const s=fixture(); s.boss.charged=true;
    setCat(s,'orange',{hp:60,shield:0}); setCat(s,'black',{hp:60,shield:30}); setCat(s,'white',{hp:60,shield:30});
    expect(makeIntent(s,1, RUNTIME_BASELINE).targetCatId).toBe('orange');
    expect(makeIntent(s,3, RUNTIME_BASELINE).targetCatId).toBe('orange');
    setCat(s,'orange',{hp:62});
    expect(makeIntent(s,3, RUNTIME_BASELINE).targetCatId).toBe('black');
    setCat(s,'black',{hp:0});
    expect(makeIntent(s,3, RUNTIME_BASELINE).targetCatId).toBe('white');
    setCat(s,'white',{hp:0});
    expect(makeIntent(s,1, RUNTIME_BASELINE).targetCatId).toBe('orange');
    expect(makeIntent(s,3, RUNTIME_BASELINE).targetCatId).toBe('orange');
  });
  it('[BOSS-03] 真实治疗改变排序后本轮意图仍打锁定目标', () => {
    const s=putInHand(fixture(),'healing_purr_1');
    setCat(s,'orange',{hp:50}); setCat(s,'black',{hp:45}); setCat(s,'white',{hp:45});
    s.intent=makeIntent(s,1, RUNTIME_BASELINE);
    expect(s.intent.targetCatId).toBe('orange');
    const heal=accepted(playCard(s,{type:'PLAY_CARD',cardId:'healing_purr_1'}, RUNTIME_BASELINE));
    expect(heal.state.cats.orange.hp).toBe(62);
    expect(heal.state.intent.targetCatId).toBe('orange');
    expect(previewIntent(heal.state, RUNTIME_BASELINE).targetCatId).toBe('orange');
    const end=accepted(endTurn(heal.state, RUNTIME_BASELINE));
    expect(eventOf(end.events,'BOSS_ACTED').targetCatId).toBe('orange');
    expect(end.state.cats.orange.hp).toBe(44);
    expect(end.state.cats.black.hp).toBe(45);
  });
  it('[BOSS-05] 伤害固定，无元素/黑猫/连击/伤害RNG，先盾再扣HP', () => {
    const s=fixture(); s.turn=3; s.boss.charged=true; s.boss.hp=1; s.comboCount=8;
    setCat(s,'black',{hp:40,shield:12}); s.intent=makeIntent(s,3, RUNTIME_BASELINE);
    const result=accepted(endTurn(s, RUNTIME_BASELINE));
    expect(eventOf(result.events,'CAT_DAMAGED')).toMatchObject({targetCatId:'black',raw:45,
      orangeReduction:0,shieldBefore:12,shieldAbsorbed:12,shieldAfter:0,hpBefore:40,hpAfter:7,hpLoss:33,overkill:0,downed:false});
    expect(result.state.rng.damageState).toBe(s.rng.damageState);
    expect(result.state.stats).toMatchObject({damageTakenRaw:45,damageTakenHp:33,shieldAbsorbed:12});
  });
  it.each([1,3])('[BOSS-06] 夹具锁定目标已死后按原招式重选，turn=%i', turn => {
    const s=fixture(); s.turn=turn; s.boss.charged=true;
    s.intent=makeIntent(s,turn, RUNTIME_BASELINE); const locked=s.intent.targetCatId!;
    setCat(s,locked,{hp:0});
    const predicted=previewIntent(s, RUNTIME_BASELINE);
    const result=accepted(endTurn(s, RUNTIME_BASELINE));
    const boss=eventOf(result.events,'BOSS_ACTED');
    expect(boss.retargeted).toBe(true);
    expect(boss.targetCatId).toBe(turn===1 ? 'black' : 'white');
    expect(boss.targetCatId).toBe(predicted.targetCatId);
    expect(eventOf(result.events,'CAT_DAMAGED').hpLoss).toBe(predicted.predictedHpLoss);
  });
});
