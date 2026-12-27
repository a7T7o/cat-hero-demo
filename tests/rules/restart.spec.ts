import { describe, expect, it } from 'vitest';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { createInitialState, endTurn, getLegalActions, makeIntent, playCard, restartGame } from '../../src/domain';
import type { GameState } from '../../src/domain';
import { applyTuningOverrides } from '../../src/data/tuning';
import { accepted, deepFreeze, fixture, putInHand, setCat } from '../fixtures/state';

const normalized=(state:GameState)=>({...state,generation:1,log:state.log.map(event=>({...event,generation:1}))});
function openingSequence(state:GameState):GameState {
  let cur = putInHand(state, 'fire_claw_1');
  let s=accepted(playCard(cur,{type:'PLAY_CARD',cardId:'fire_claw_1'}, RUNTIME_BASELINE)).state;
  s=accepted(playCard(s,{type:'PLAY_CARD',cardId:'water_veil_1',targetCatId:'black'}, RUNTIME_BASELINE)).state;
  s=accepted(endTurn(s, RUNTIME_BASELINE)).state;
  cur = putInHand(s, 'healing_purr_2');
  s=accepted(playCard(cur,{type:'PLAY_CARD',cardId:'healing_purr_2'}, RUNTIME_BASELINE)).state;
  return accepted(endTurn(s, RUNTIME_BASELINE)).state;
}

describe('全量重开', () => {
  it('[RST-01/PAS-05] 真实中局伤害/燃烧/受击/加盾/治疗后全字段复位', () => {
    const mid=openingSequence(fixture(20261215));
    expect(mid.stats.cardsPlayed).toBe(3);
    expect(mid.stats.healingDone).toBe(12); // 按血量比例最低：橘猫 62/80（77.5%）优先于满血黑猫。
    expect(mid.stats.damageTakenHp).toBe(18);
    expect(mid.stats.shieldOverflow).toBe(0);
    expect(mid.stats.healingOverflow).toBe(0);
    expect(mid.boss.charged).toBe(true);
    const before=structuredClone(mid);
    const reset=restartGame(deepFreeze(mid), RUNTIME_BASELINE);
    expect(normalized(reset)).toEqual(fixture(20261215));
    expect(reset.generation).toBe(2);
    expect(reset.log[0]).toMatchObject({type:'GAME_STARTED',seq:1,generation:2});
    expect(reset.nextSeq).toBe(10);
    expect(mid).toEqual(before);
  });
  it('[RST-02] 同串命令重开前后全部事件/状态一致，仅generation不同', () => {
    const one=openingSequence(fixture(20261215));
    const two=openingSequence(restartGame(one, RUNTIME_BASELINE));
    expect(normalized(two)).toEqual(normalized(one));
    expect(two.generation).toBe(2);
    expect(two.log.every(event=>event.generation===2)).toBe(true);
  });
  it('[RST-03] 胜利、全灭、超时后均能恢复新局，终局命令一律无副作用', () => {
    const win=fixture(20261215); win.boss.hp=1;
    const won=accepted(playCard(win,{type:'PLAY_CARD',cardId:'claw_1'}, RUNTIME_BASELINE)).state;
    const wipe=fixture(20261215); setCat(wipe,'orange',{hp:0}); setCat(wipe,'white',{hp:0}); setCat(wipe,'black',{hp:1});
    wipe.intent=makeIntent(wipe,1, RUNTIME_BASELINE);
    const wiped=accepted(endTurn(wipe, RUNTIME_BASELINE)).state;
    const timeout=fixture(20261215); timeout.turn=10; timeout.intent=makeIntent(timeout,10, RUNTIME_BASELINE);
    const timed=accepted(endTurn(timeout, RUNTIME_BASELINE)).state;
    expect([won.result,wiped.result,timed.result]).toEqual(['VICTORY','DEFEAT_WIPE','DEFEAT_TIMEOUT']);
    for (const over of [won,wiped,timed]) {
      const before=structuredClone(over);
      expect(endTurn(over, RUNTIME_BASELINE)).toMatchObject({ok:false,events:[],error:{code:'GAME_OVER'}});
      expect(playCard(over,{type:'PLAY_CARD',cardId:'unknown_1'}, RUNTIME_BASELINE)).toMatchObject({ok:false,events:[],error:{code:'GAME_OVER'}});
      expect(getLegalActions(over, RUNTIME_BASELINE)).toEqual([]);
      expect(over).toEqual(before);
      expect(normalized(restartGame(over, RUNTIME_BASELINE))).toEqual(fixture(20261215));
    }
  });
  it('[RST-01] 任意测试seed重开仍回默认seed；连续重开generation严格递增', () => {
    let s=createInitialState(42,8, RUNTIME_BASELINE);
    for (let generation=9;generation<=12;generation++) {
      s=restartGame(s, RUNTIME_BASELINE); expect(s.generation).toBe(generation);
      expect(s.seed).toBe(20261215);
      expect(normalized(s)).toEqual(fixture(20261215));
    }
  });
  it('[RST-01/SIM-06] 传入数值配置在初始化/重开/出牌/意图/盾/治疗均生效', () => {
    const config=applyTuningOverrides({'boss.maxHp':280,'boss.cycle[0].damage':24,
      'boss.cycle[2].chargedDamage':50,'cards[0].damageBase':15,'cards[1].shieldBase':15,
      'cards[2].damageBase':23,'cards[3].damageBase':13,'cards[4].shieldBase':13,
      'cards[5].healBase':13,'cards[6].damageBase':39});
    const s=createInitialState(20261221,1,config);
    expect(s.boss.hp).toBe(280); expect(s.intent.actualDamage).toBe(24);
    const hit=accepted(playCard(s,{type:'PLAY_CARD',cardId:'claw_3'},config));
    expect(hit.state.boss.hp).toBe(265);
    const end=accepted(endTurn(hit.state,config));
    expect(end.state.cats.orange.hp).toBe(58);
    expect(restartGame(end.state,config).boss.hp).toBe(280);
    const heavy=structuredClone(s); heavy.boss.charged=true;
    expect(makeIntent(heavy,3,config)).toMatchObject({baseDamage:30,actualDamage:50});
    const shield=accepted(playCard(s,{type:'PLAY_CARD',cardId:'tail_guard_2',targetCatId:'white'},config));
    expect(shield.state.cats.white.shield).toBe(15);
    const heal=putInHand(createInitialState(20261221,1,config),'healing_purr_1'); heal.cats.black.hp=30;
    expect(accepted(playCard(heal,{type:'PLAY_CARD',cardId:'healing_purr_1'},config)).state.cats.black.hp).toBe(45);
    expect(createInitialState(undefined, undefined, RUNTIME_BASELINE).boss.hp).toBe(260);
  });
});
