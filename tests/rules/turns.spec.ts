import { describe, expect, it } from 'vitest';
import { applyBossAttackToCat, CAT_IDS, createInitialState, endTurn, energyForTurn, makeIntent, playCard, previewIntent } from '../../src/domain';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { DEFAULT_SEED } from '../../src/data/baseline';
import { accepted, deepFreeze, eventOf, fixture, putInHand, setCat } from '../fixtures/state';

describe('能量每回合固定 3 点、不累积（题面 §3.3）', () => {
  it('[ENERGY-01] 默认开局 3 能量，TURN_STARTED 记录 3', () => {
    const s = createInitialState(DEFAULT_SEED, 1, RUNTIME_BASELINE);
    expect(s.energy).toBe(3);
    expect(eventOf(s.log, 'TURN_STARTED')).toMatchObject({ turn: 1, energy: 3 });
    expect(RUNTIME_BASELINE.energy).toEqual({ perTurn: 3, carryOver: false });
  });
  it.each([1, 3])('[ENERGY-02] 猫倒下瞬间不扣除或截断本回合剩余的 %i 点能量', remaining => {
    const s = fixture(DEFAULT_SEED); s.energy = remaining;
    const before = structuredClone(s);
    const result = accepted(applyBossAttackToCat(deepFreeze(s), 'black', 60, RUNTIME_BASELINE));
    expect(result.state.cats.black).toMatchObject({ hp: 0, alive: false });
    expect(result.state.energy).toBe(remaining);
    expect(energyForTurn(result.state, RUNTIME_BASELINE)).toBe(3);
    expect(result.events.map(event => event.type)).toEqual(['CAT_DAMAGED', 'CAT_DOWNED']);
    expect(result.state.rng).toEqual(before.rng);
    expect(s).toEqual(before);
  });
  it('[ENERGY-03] 猫倒下后下一回合能量仍补充到 3 点，不随存活猫数减少', () => {
    const firstDown = accepted(applyBossAttackToCat(fixture(DEFAULT_SEED), 'black', 60, RUNTIME_BASELINE));
    const turn2 = accepted(endTurn(firstDown.state, RUNTIME_BASELINE));
    expect(turn2.state).toMatchObject({ turn: 2, energy: 3 });
    expect(eventOf(turn2.events, 'TURN_STARTED')).toMatchObject({ turn: 2, energy: 3 });
    const secondDown = accepted(applyBossAttackToCat(turn2.state, 'white', 60, RUNTIME_BASELINE));
    expect(secondDown.state.energy).toBe(3);
    const turn3 = accepted(endTurn(secondDown.state, RUNTIME_BASELINE));
    expect(turn3.state).toMatchObject({ turn: 3, energy: 3 });
    expect(eventOf(turn3.events, 'TURN_STARTED')).toMatchObject({ turn: 3, energy: 3 });
  });
  it('[ENERGY-04] Boss 行动击倒猫后下一回合能量仍是 3，并保持事件顺序', () => {
    const s = fixture(DEFAULT_SEED); s.turn = 3; s.boss.charged = true;
    setCat(s, 'black', { hp: 15 }); s.intent = makeIntent(s, 3, RUNTIME_BASELINE);
    const result = accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state).toMatchObject({ turn: 4, energy: 3 });
    expect(result.state.cats.black.alive).toBe(false);
    expect(result.events.map(event => event.type)).toEqual(['CAT_DAMAGED', 'CAT_DOWNED', 'BOSS_ACTED',
      'TURN_STARTED', 'INTENT_REVEALED', 'CARD_DRAWN', 'CARD_DRAWN']);
    expect(eventOf(result.events, 'TURN_STARTED')).toMatchObject({ turn: 4, energy: 3 });
    expect(result.state.rng).toEqual(s.rng);
  });
  it('[ENERGY-05] 提前全灭当局结束，不进入下一回合或抽牌', () => {
    const s = fixture(DEFAULT_SEED); s.turn = 3; s.boss.charged = true; s.energy = 1;
    setCat(s, 'orange', { hp: 0 }); setCat(s, 'white', { hp: 0 }); setCat(s, 'black', { hp: 1 });
    s.intent = makeIntent(s, 3, RUNTIME_BASELINE);
    const result = accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state).toMatchObject({ turn: 3, endedOnTurn: 3, result: 'DEFEAT_WIPE', phase: 'GAME_OVER', energy: 1 });
    expect(energyForTurn(result.state, RUNTIME_BASELINE)).toBe(3);
    expect(result.events.map(event => event.type)).toEqual(['CAT_DAMAGED', 'CAT_DOWNED', 'BOSS_ACTED', 'GAME_ENDED']);
    expect(endTurn(result.state, RUNTIME_BASELINE)).toMatchObject({ ok: false, events: [], error: { code: 'GAME_OVER' } });
  });
  it.each([3, 2, 1])('[ENERGY-06] %i 猫存活时每回合都重置为 3，不累积剩余能量', aliveCount => {
    for (const remaining of [0, 1, 3]) {
      const s = fixture(DEFAULT_SEED); s.turn = 2; s.energy = remaining;
      for (const id of CAT_IDS.slice(aliveCount)) setCat(s, id, { hp: 0 });
      s.intent = makeIntent(s, 2, RUNTIME_BASELINE);
      const result = accepted(endTurn(s, RUNTIME_BASELINE));
      expect(result.state.energy).toBe(3);
      expect(eventOf(result.events, 'TURN_STARTED')).toMatchObject({ turn: 3, energy: 3 });
    }
  });
  it.each([3, 2, 1, 0])('[ENERGY-07] 查询 %i 只存活猫时的每回合能量只读，不改状态', aliveCount => {
    const s = fixture(DEFAULT_SEED); s.energy = 1;
    for (const id of CAT_IDS.slice(aliveCount)) setCat(s, id, { hp: 0 });
    const config = { ...RUNTIME_BASELINE, energy: { perTurn: 4, carryOver: false } as const };
    const before = structuredClone(s), configBefore = structuredClone(config);
    deepFreeze(s); deepFreeze(config);
    expect(energyForTurn(s, RUNTIME_BASELINE)).toBe(3);
    expect(energyForTurn(s, config)).toBe(4);
    expect(energyForTurn(s, config)).toBe(4);
    expect(s).toEqual(before);
    expect(config).toEqual(configBefore);
  });
  it('[ENERGY-08] 能量只取决于每回合配置，与存活判定无关', () => {
    const s = fixture(DEFAULT_SEED);
    s.cats.black.alive = false;
    s.cats.white.hp = 0;
    expect(energyForTurn(s, RUNTIME_BASELINE)).toBe(3);
  });
  it('[ENERGY-09] 修改配置 perTurn 同时用于初始化、查询与下一回合重置', () => {
    const config = { ...RUNTIME_BASELINE, energy: { perTurn: 5, carryOver: false } as const };
    const s = createInitialState(DEFAULT_SEED, 1, config);
    expect(s.energy).toBe(5);
    setCat(s, 'black', { hp: 0 }); setCat(s, 'white', { hp: 0 }); s.energy = 0;
    const result = accepted(endTurn(s, config));
    expect(result.state.energy).toBe(5);
    expect(energyForTurn(result.state, config)).toBe(5);
    expect(eventOf(result.events, 'TURN_STARTED').energy).toBe(5);
    const oneConfig = { ...RUNTIME_BASELINE, energy: { perTurn: 1, carryOver: false } as const };
    expect(createInitialState(DEFAULT_SEED, 1, oneConfig).energy).toBe(1);
    expect(accepted(endTurn(s, oneConfig)).state.energy).toBe(1);
  });
});

describe('回合与终局顺序', () => {
  it('[TURN-01/DECK-02/PAS-05] 回合开始清能量/连击/减伤标记，盾保留，先揭示意图再抽牌', () => {
    const s=fixture(DEFAULT_SEED); s.energy=0; s.comboCount=3; s.orangeReductionUsed=true; s.cats.white.shield=12;
    const result=accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state).toMatchObject({turn:2,phase:'PLAYER_ACTION',energy:3,comboCount:0,orangeReductionUsed:false});
    expect(result.state.cats.white.shield).toBe(12);
    expect(result.events.map(event=>event.type)).toEqual(['CAT_DAMAGED','BOSS_ACTED','TURN_STARTED',
      'INTENT_REVEALED','CARD_DRAWN','CARD_DRAWN']);
    expect(result.state.intent).toMatchObject({turnType:'charge',targetCatId:null,actualDamage:0,revealedAtTurn:2});
    const s2=fixture(DEFAULT_SEED); s2.energy=2;
    expect(accepted(endTurn(s2, RUNTIME_BASELINE)).state.energy).toBe(3);
  });
  it('[TURN-03] 两跳固定燃烧在 Boss 行动前，计实际伤害、不消耗随机或连击', () => {
    const s=fixture(DEFAULT_SEED); s.boss.burningTicks=2; s.comboCount=5;
    const first=accepted(endTurn(s, RUNTIME_BASELINE));
    expect(first.events[0]).toMatchObject({type:'BURN_TICK',damage:3,hpBefore:260,hpAfter:257,ticksBefore:2,ticksAfter:1});
    expect(first.state.stats).toMatchObject({burnDamageDealt:3,damageDealtToBoss:3});
    expect(first.state.rng.damageState).toBe(s.rng.damageState);
    expect(first.state.boss.burningTicks).toBe(1);
    const second=accepted(endTurn(first.state, RUNTIME_BASELINE));
    expect(second.state.boss.hp).toBe(254);
    expect(second.state.boss.burningTicks).toBe(0);
    expect(second.state.stats.burnDamageDealt).toBe(6);
    const third=accepted(endTurn(second.state, RUNTIME_BASELINE));
    expect(third.events.some(event=>event.type==='BURN_TICK')).toBe(false);
  });
  it.each([1,10])('[TURN-04/TURN-08] T%i 燃烧先击杀 Boss，不产生 Boss 或猫受击事件', turn => {
    const s=fixture(DEFAULT_SEED); s.turn=turn; s.intent=makeIntent(s,turn, RUNTIME_BASELINE); s.boss.hp=2; s.boss.burningTicks=2;
    const cats=structuredClone(s.cats);
    const result=accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state).toMatchObject({result:'VICTORY',phase:'GAME_OVER',turn,endedOnTurn:turn});
    expect(result.state.boss).toMatchObject({hp:0,burningTicks:1});
    expect(result.state.cats).toEqual(cats);
    expect(result.events.map(event=>event.type)).toEqual(['BURN_TICK','GAME_ENDED']);
    expect(result.state.stats).toMatchObject({burnDamageDealt:2,damageDealtToBoss:2,overkillToBoss:1});
    expect(previewIntent(result.state, RUNTIME_BASELINE).canAct).toBe(false);
  });
  it('[TURN-05] 风刃击杀仍完成抽牌和入弃牌，再结束游戏', () => {
    const s=putInHand(fixture(DEFAULT_SEED),'wind_blade_1'); s.boss.hp=1;
    const result=accepted(playCard(s,{type:'PLAY_CARD',cardId:'wind_blade_1'}, RUNTIME_BASELINE));
    expect(result.state.result).toBe('VICTORY');
    expect(result.state.resolving).toBe(null);
    expect(result.events.map(event=>event.type)).toEqual(['CARD_PLAYED','BOSS_DAMAGED','CARD_DRAWN','CARD_DISCARDED','GAME_ENDED']);
    expect(result.state.comboCount).toBe(1);
    expect(result.state.stats.cardsPlayed).toBe(1);
  });
  it('[TURN-06] T10 先 Boss 正常行动，之后超时，无 T11/新意图/抽牌', () => {
    const s=fixture(DEFAULT_SEED); s.turn=10; s.intent=makeIntent(s,10, RUNTIME_BASELINE);
    const result=accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.events.map(event=>event.type)).toEqual(['CAT_DAMAGED','BOSS_ACTED','GAME_ENDED']);
    expect(result.state).toMatchObject({turn:10,endedOnTurn:10,result:'DEFEAT_TIMEOUT',phase:'GAME_OVER'});
    expect(result.state.cats.orange.hp).toBe(62);
    expect(eventOf(result.events,'BOSS_ACTED')).toMatchObject({turn:10,turnType:'normal',rawDamage:20});
  });
  it('[TURN-07] T10 Boss 击杀最后一猫判全灭，优先于超时', () => {
    const s=fixture(DEFAULT_SEED); s.turn=10;
    setCat(s,'orange',{hp:0}); setCat(s,'white',{hp:0}); setCat(s,'black',{hp:10});
    s.intent=makeIntent(s,10, RUNTIME_BASELINE);
    const result=accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state.result).toBe('DEFEAT_WIPE');
    expect(result.state.endedOnTurn).toBe(10);
    expect(result.events.map(event=>event.type)).toEqual(['CAT_DAMAGED','CAT_DOWNED','BOSS_ACTED','GAME_ENDED']);
    expect(eventOf(result.events,'CAT_DAMAGED')).toMatchObject({targetCatId:'black',hpLoss:10,overkill:10,downed:true});
  });
  it('[TURN-08] T10 玩家可花满三能量并正常出牌击杀获胜', () => {
    const s=putInHand(fixture(DEFAULT_SEED),'miao_descend_1'); s.turn=10; s.intent=makeIntent(s,10, RUNTIME_BASELINE); s.boss.hp=40;
    const result=accepted(playCard(s,{type:'PLAY_CARD',cardId:'miao_descend_1'}, RUNTIME_BASELINE));
    expect(result.state).toMatchObject({result:'VICTORY',turn:10,endedOnTurn:10,energy:0});
    expect(result.events.some(event=>event.type==='BOSS_ACTED')).toBe(false);
  });
  it('[BOSS-06/TURN-07] 夹具全员已死时不生成伪目标；Boss 同时已死则仍胜利优先', () => {
    const s=fixture(DEFAULT_SEED); for (const id of ['orange','black','white'] as const) setCat(s,id,{hp:0});
    const result=accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state.result).toBe('DEFEAT_WIPE');
    expect(result.events.map(event=>event.type)).toEqual(['GAME_ENDED']);
    s.boss.hp=0;
    expect(accepted(endTurn(s, RUNTIME_BASELINE)).state.result).toBe('VICTORY');
  });
});
