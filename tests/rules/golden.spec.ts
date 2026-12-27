import { describe, expect, it } from 'vitest';
import { createInitialState, createCardInstances, endTurn, mulberry32Next, pctFromU,
  restartGame } from '../../src/domain';
import { RUNTIME_BASELINE as CFG } from '../../src/data/runtime-baseline';
import { fixture } from '../fixtures/state';
import { DEFAULT_SEED } from '../../src/data/baseline';

const SHUFFLE_U = [0.337916595396, 0.850531566655, 0.151937473798, 0.171317765256,
  0.719202480745, 0.851815710077, 0.407779427245, 0.537777603371, 0.64990465343, 0.994771739934,
  0.867872945964, 0.836402976187];
const DAMAGE_U = [0.157271100907, 0.026651941938, 0.077855473151, 0.392282305984,
  0.691388261504, 0.884876582306];

describe('随机数与初始化黄金值', () => {
  it('[ACC-02/DMG-04] Mulberry32 双流前值及 pct 档位', () => {
    let shuffle = DEFAULT_SEED;
    for (const expected of SHUFFLE_U) {
      const next = mulberry32Next(shuffle); shuffle = next.state;
      expect(next.u).toBeCloseTo(expected, 12);
    }
    let damage = (DEFAULT_SEED ^ 0xA5A5A5A5) >>> 0;
    expect(DAMAGE_U.map(expected => {
      const next = mulberry32Next(damage); damage = next.state;
      expect(next.u).toBeCloseTo(expected, 12);
      return pctFromU(next.u, CFG);
    })).toEqual([96, 95, 95, 99, 102, 104]);
    let state = DEFAULT_SEED;
    const ij: number[][] = [];
    const shuffled = createCardInstances(CFG);
    for (let i=11;i>=1;i--) {
      const next=mulberry32Next(state); state=next.state;
      const j=Math.floor(next.u*(i+1)); ij.push([i,j]);
      [shuffled[i],shuffled[j]]=[shuffled[j]!,shuffled[i]!];
    }
    expect(ij).toEqual([[11,4],[10,9],[9,1],[8,1],[7,5],[6,5],[5,2],[4,2],[3,2],[2,2],[1,1]]);
    expect(shuffled).toEqual(['claw_1','water_veil_1','tail_guard_1','miao_descend_1','fire_claw_2','claw_3',
      'wind_blade_1','fire_claw_1','healing_purr_2','claw_2','healing_purr_1','tail_guard_2']);
    expect(pctFromU(0, CFG)).toBe(95);
    expect(pctFromU(0.999999999, CFG)).toBe(105);
    for (let k = 0; k < 11; k++) expect(pctFromU(k / 11, CFG)).toBe(95 + k);
  });
  it('[ACC-02/ACC-04/DECK-01/BOSS-01] 原题基线默认seed初始状态精确', () => {
    const s = createInitialState(DEFAULT_SEED, 1, CFG);
    const { hand, deck, intent, log, ...rest } = s;
    expect(rest).toEqual({schemaVersion:'1.0.0',rulesVersion:'1.0.0',
      configSha:'13fe4c571d92db59076b8fc341be6463505082aeeeb2a6a9922d2791a26699cd',
      generation:1,seed:20261215,turn:1,phase:'PLAYER_ACTION',energy:3,comboCount:0,orangeReductionUsed:false,
      cats:{orange:{id:'orange',hp:80,shield:0,alive:true,burning:false},
        black:{id:'black',hp:60,shield:0,alive:true,burning:false},white:{id:'white',hp:60,shield:0,alive:true,burning:false}},
      boss:{hp:260,maxHp:260,element:'wind',burningTicks:0,charged:false},discard:[],resolving:null,
      rng:{shuffleState:2987615974,damageState:2760936698},
      stats:{cardsPlayed:0,playedByName:{claw:0,tail_guard:0,fire_claw:0,wind_blade:0,water_veil:0,healing_purr:0,miao_descend:0},
        damageDealtToBoss:0,overkillToBoss:0,damageTakenHp:0,damageTakenRaw:0,shieldAbsorbed:0,healingDone:0,
        healingOverflow:0,shieldOverflow:0,burnDamageDealt:0,overflowCount:0,reshuffleCount:0},
      result:null,endedOnTurn:null,nextSeq:10});
    expect(s.hand).toEqual(['claw_1', 'water_veil_1', 'tail_guard_1', 'miao_descend_1', 'fire_claw_2']);
    expect(s.deck).toEqual(['claw_3', 'wind_blade_1', 'fire_claw_1', 'healing_purr_2', 'claw_2', 'healing_purr_1', 'tail_guard_2']);
    expect(s.intent).toEqual({ turnType: 'normal', label: '普攻', baseDamage: 20,
      actualDamage: 20, targetCatId: 'orange', revealedAtTurn: 1 });
    expect(s.rng.damageState).toBe((DEFAULT_SEED ^ 0xA5A5A5A5) >>> 0);
    let expectedShuffleState = DEFAULT_SEED;
    for (let i = 0; i < 11; i++) expectedShuffleState = mulberry32Next(expectedShuffleState).state;
    expect(s.rng.shuffleState).toBe(expectedShuffleState);
    expect(s.log.map(event => event.type)).toEqual(['GAME_STARTED', 'DECK_SHUFFLED',
      'CARD_DRAWN', 'CARD_DRAWN', 'CARD_DRAWN', 'CARD_DRAWN', 'CARD_DRAWN', 'TURN_STARTED', 'INTENT_REVEALED']);
  });
  it('[ACC-03/INV-01] 零行动完整十回合轨迹与实体守恒', () => {
    let s = fixture(DEFAULT_SEED);
    const hpByTurn: number[][] = [];
    const targets: (string | null)[] = [];
    while (!s.result) {
      targets.push(s.intent.targetCatId);
      const result = endTurn(s, CFG);
      expect(result.ok).toBe(true);
      if (!result.ok) break;
      s = result.state;
      hpByTurn.push([s.cats.orange.hp, s.cats.black.hp, s.cats.white.hp]);
      const ids = [...s.deck, ...s.hand, ...s.discard, ...(s.resolving ? [s.resolving] : [])];
      expect([...ids].sort()).toEqual(['claw_1', 'claw_2', 'claw_3', 'fire_claw_1', 'fire_claw_2',
        'healing_purr_1', 'healing_purr_2', 'miao_descend_1', 'tail_guard_1', 'tail_guard_2',
        'water_veil_1', 'wind_blade_1'].sort());
    }
    expect(targets).toEqual(['orange', null, 'black', 'orange', null, 'black', 'white', null, 'white', 'orange']);
    expect(hpByTurn).toEqual([[62,60,60],[62,60,60],[62,15,60],[44,15,60],[44,15,60],
      [44,0,60],[44,0,40],[44,0,40],[44,0,0],[26,0,0]]);
    expect(s.result).toBe('DEFEAT_TIMEOUT');
    expect(s.stats).toMatchObject({ cardsPlayed: 0, damageTakenRaw: 215, damageTakenHp: 174,
      overflowCount: 15, reshuffleCount: 3, damageDealtToBoss:0, overkillToBoss:0,
      burnDamageDealt:0,shieldAbsorbed:0,healingDone:0 });
    const hits=s.log.filter(e=>e.type==='CAT_DAMAGED');
    expect(hits.map(e=>[e.turn,e.targetCatId,e.raw,e.orangeReduction,e.shieldAbsorbed,e.hpLoss,e.overkill]))
      .toEqual([[1,'orange',20,2,0,18,0],[3,'black',45,0,0,45,0],[4,'orange',20,2,0,18,0],
        [6,'black',45,0,0,15,30],[7,'white',20,0,0,20,0],[9,'white',45,0,0,40,5],[10,'orange',20,2,0,18,0]]);
    expect(s.log.filter(e=>e.type==='CAT_DOWNED').map(e=>[e.targetCatId,e.turn])).toEqual([['black',6],['white',9]]);
    expect(s.log.filter(e=>e.type==='TURN_STARTED').map(e=>[e.turn,e.energy]))
      .toEqual([[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[8,3],[9,3],[10,3]]);
    expect(s.energy).toBe(3);
    expect(s.log.filter(e=>e.type==='DECK_RESHUFFLED').map(e=>[e.deckCount,e.discardBeforeCount]))
      .toEqual([[4,4],[4,4],[4,4]]);
    expect(s.hand).toEqual(['claw_1','water_veil_1','tail_guard_1','miao_descend_1','fire_claw_2','claw_3','wind_blade_1','fire_claw_1']);
    expect(s.deck).toEqual(['healing_purr_2']);
    expect(s.discard).toEqual(['tail_guard_2','healing_purr_1','claw_2']);
  });
  it('[RST-01/RST-02] 重开复现默认状态并递增 generation', () => {
    const s = fixture(DEFAULT_SEED);
    const opened = restartGame({ ...s, generation: 9 }, CFG);
    expect(opened.generation).toBe(10);
    expect({ ...opened, generation: 1, log: opened.log.map(event => ({ ...event, generation: 1 })) }).toEqual(fixture(DEFAULT_SEED));
  });
});
