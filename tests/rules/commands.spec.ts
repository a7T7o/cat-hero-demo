import { describe, expect, it } from 'vitest';
import { createInitialState, endTurn, getLegalActions, playCard, previewCard } from '../../src/domain';
import type { CatId, ErrorCode, GameState, PlayCardCommand } from '../../src/domain';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { EFFECTIVE_CONFIG } from '../../src/data/tuning';
import type { EngineConfig } from '../../src/domain';
import { accepted, deepFreeze, eventOf, fixture, putInHand, setCat } from '../fixtures/state';

function rejects(s: GameState, cmd: PlayCardCommand, code: ErrorCode) {
  const before=structuredClone(s);
  const result=playCard(deepFreeze(s),cmd, RUNTIME_BASELINE);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('expected rejection');
  expect(result.error.code).toBe(code);
  expect(result.events).toEqual([]);
  expect(result.state).toBe(s);
  expect(result.state).toEqual(before);
  expect(previewCard(s,cmd.cardId,cmd.targetCatId, RUNTIME_BASELINE)).toEqual({legal:false,error:result.error});
}
const cmd=(cardId:string,targetCatId?:CatId):PlayCardCommand=>({type:'PLAY_CARD',cardId,targetCatId});

describe('命令校验、无副作用与合法动作', () => {
  it('[CMD-01/CMD-02] 七类错误码与固定优先序', () => {
    const over=fixture(); over.result='VICTORY'; over.phase='END_TURN'; over.energy=0;
    rejects(over,cmd('bogus_1','white'),'GAME_OVER');
    const phase=fixture(); phase.phase='END_TURN'; phase.energy=0;
    rejects(phase,cmd('bogus_1'),'WRONG_PHASE');
    const unknown=fixture(); unknown.energy=0;
    rejects(unknown,cmd('claw_4'),'UNKNOWN_CARD');
    const missing=fixture(); missing.energy=0;
    rejects(missing,cmd('miao_descend_1','white'),'CARD_NOT_IN_HAND');
    const energy=putInHand(fixture(),'miao_descend_1'); energy.energy=0;
    rejects(energy,cmd('miao_descend_1','white'),'INSUFFICIENT_ENERGY');
    rejects(fixture(),cmd('tail_guard_2'),'INVALID_TARGET');
    rejects(fixture(),cmd('claw_3','orange'),'UNEXPECTED_TARGET');
  });
  it('[CMD-01] 盾牌缺失/未知/阵亡目标拒绝；治疗可指定活猫，攻击牌带目标拒绝', () => {
    for (const id of ['tail_guard_2','water_veil_1']) {
      rejects(fixture(),cmd(id),'INVALID_TARGET');
      rejects(fixture(),cmd(id,'purple' as CatId),'INVALID_TARGET');
      const dead=fixture(); setCat(dead,'white',{hp:0});
      rejects(dead,cmd(id,'white'),'INVALID_TARGET');
    }
    for (const id of ['claw_3','fire_claw_1','wind_blade_1','miao_descend_1']) {
      rejects(putInHand(fixture(),id),cmd(id,'white'),'UNEXPECTED_TARGET');
    }
    // 治疗牌：不指定时默认伤势比例最重；指定则按玩家选的那只（支持点其他活猫改目标）。
    const heal = putInHand(fixture(),'healing_purr_1');
    setCat(heal,'orange',{hp:30}); setCat(heal,'black',{hp:45}); setCat(heal,'white',{hp:40});
    expect(previewCard(heal,'healing_purr_1', undefined, RUNTIME_BASELINE)).toMatchObject({ legal:true, kind:'heal', targetCatId:'orange', before:30, after:42 });
    expect(previewCard(heal,'healing_purr_1','black', RUNTIME_BASELINE)).toMatchObject({ legal:true, kind:'heal', targetCatId:'black', before:45, after:57 });
    const dead = putInHand(fixture(),'healing_purr_1'); setCat(dead,'white',{hp:0});
    rejects(dead,cmd('healing_purr_1','white'),'INVALID_TARGET');
    const played = accepted(playCard(heal,cmd('healing_purr_1','white'), RUNTIME_BASELINE));
    expect(played.state.cats.white.hp).toBe(52);
    expect(played.state.cats.orange.hp).toBe(30);
  });
  it('[CMD-03/CMD-05] 冻结原state可重复调用，结果相同；新state第二次同卡失败', () => {
    const s=deepFreeze(fixture()); const before=structuredClone(s);
    const first=accepted(playCard(s,cmd('claw_3'), RUNTIME_BASELINE));
    expect(playCard(s,cmd('claw_3'), RUNTIME_BASELINE)).toEqual(first);
    expect(s).toEqual(before);
    rejects(first.state,cmd('claw_3'),'CARD_NOT_IN_HAND');
    expect(endTurn(s, RUNTIME_BASELINE)).toEqual(endTurn(s, RUNTIME_BASELINE));
    expect(s).toEqual(before);
  });
  it('[CMD-04] 按牌表→手牌位置→目标序生成所有可支付动作，不含END_TURN', () => {
    const s=fixture();
    expect(getLegalActions(s, RUNTIME_BASELINE)).toEqual([
      {cardId:'claw_3'},{cardId:'claw_1'},
      {cardId:'tail_guard_2',targetCatId:'orange'},{cardId:'tail_guard_2',targetCatId:'black'},
      {cardId:'tail_guard_2',targetCatId:'white'},
      {cardId:'fire_claw_1'},
      {cardId:'water_veil_1',targetCatId:'orange'},{cardId:'water_veil_1',targetCatId:'black'},
      {cardId:'water_veil_1',targetCatId:'white'},
    ]);
    for (const action of getLegalActions(s, RUNTIME_BASELINE)) expect(playCard(s,{type:'PLAY_CARD',...action}, RUNTIME_BASELINE).ok).toBe(true);
    const alive=fixture(); setCat(alive,'black',{hp:0}); setCat(alive,'white',{hp:0}); alive.energy=1;
    const legal=getLegalActions(alive, RUNTIME_BASELINE);
    expect(legal).toHaveLength(4);
    expect(legal.some(a=>a.cardId==='fire_claw_1')).toBe(false);
    expect(legal.filter(a=>a.targetCatId).map(a=>a.targetCatId)).toEqual(['orange','orange']);
    alive.energy=0; expect(getLegalActions(alive, RUNTIME_BASELINE)).toEqual([]);
    const over=fixture(); over.result='DEFEAT_TIMEOUT'; expect(getLegalActions(over, RUNTIME_BASELINE)).toEqual([]);
    const busy=fixture(); busy.phase='END_TURN'; expect(getLegalActions(busy, RUNTIME_BASELINE)).toEqual([]);
  });
  it('[TURN-01/R-04] 自造零费爪击夹具可正常结算，原题爪击仍为1费', () => {
    const config: EngineConfig={...RUNTIME_BASELINE,cards:[
      {...RUNTIME_BASELINE.cards[0],cost:0},RUNTIME_BASELINE.cards[1],RUNTIME_BASELINE.cards[2],
      RUNTIME_BASELINE.cards[3],RUNTIME_BASELINE.cards[4],RUNTIME_BASELINE.cards[5],RUNTIME_BASELINE.cards[6]]};
    const s=fixture(); s.energy=0;
    expect(getLegalActions(s,config).map(action=>action.cardId)).toEqual(['claw_3','claw_1']);
    const result=accepted(playCard(s,cmd('claw_3'),config));
    expect(result.state.energy).toBe(0);
    expect(result.state.boss.hp).toBe(248);
    expect(RUNTIME_BASELINE.cards[0].cost).toBe(1);
  });
  it('[CMD-ENERGY] 水幕保持题面 1 费：0 能量不可施放，1 能量可施放并结算护盾/净化', () => {
    const s = fixture(20261215, EFFECTIVE_CONFIG);
    s.energy = 0;
    s.cats.black.burning = true;
    expect(getLegalActions(s, EFFECTIVE_CONFIG)).toEqual([]);
    expect(previewCard(s, 'water_veil_1', 'black', EFFECTIVE_CONFIG)).toMatchObject({
      legal: false, error: { code: 'INSUFFICIENT_ENERGY' },
    });
    s.energy = 1;
    expect(getLegalActions(s, EFFECTIVE_CONFIG).filter(a => a.cardId === 'water_veil_1')).toEqual([
      { cardId: 'water_veil_1', targetCatId: 'orange' },
      { cardId: 'water_veil_1', targetCatId: 'black' },
      { cardId: 'water_veil_1', targetCatId: 'white' },
    ]);
    const result = accepted(playCard(s, cmd('water_veil_1', 'black'), EFFECTIVE_CONFIG));
    expect(result.state).toMatchObject({ turn: 1, phase: 'PLAYER_ACTION', energy: 0, result: null });
    expect(result.state.cats.black).toMatchObject({ hp: 60, shield: 10, burning: false });
    expect(result.events.map(event => event.type)).toEqual(['CARD_PLAYED', 'SHIELD_GAINED', 'BURN_CLEARED', 'CARD_DISCARDED']);
    expect(eventOf(result.events, 'CARD_PLAYED')).toMatchObject({ cost: 1, energyAfter: 0 });
    expect(result.state.discard).toEqual(['water_veil_1']);
  });
  it('[CMD-01/TURN-02] 非行动阶段结束回合失败，终局结束回合优先GAME_OVER', () => {
    const busy=fixture(); busy.phase='END_TURN';
    const failed=endTurn(deepFreeze(busy), RUNTIME_BASELINE);
    expect(failed).toMatchObject({ok:false,error:{code:'WRONG_PHASE'},events:[]});
    expect(failed.state).toBe(busy);
    const over=createInitialState(undefined, undefined, RUNTIME_BASELINE); over.result='VICTORY';
    expect(endTurn(over, RUNTIME_BASELINE)).toMatchObject({ok:false,error:{code:'GAME_OVER'},events:[]});
  });
});
