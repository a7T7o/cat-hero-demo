import { describe, expect, it } from 'vitest';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { createCardInstances, endTurn, fisherYates, mulberry32Next, playCard } from '../../src/domain';
import { accepted, eventOf, fixture, partition } from '../fixtures/state';

const wind = { type:'PLAY_CARD' as const, cardId:'wind_blade_1' };
const all = () => createCardInstances(RUNTIME_BASELINE).sort();
const ids = (s: ReturnType<typeof fixture>) => [...s.deck,...s.hand,...s.discard,...(s.resolving ? [s.resolving] : [])].sort();

describe('牌区、抽牌与重洗', () => {
  it('[DECK-01] 开局只抽五，牌库索引0为顶，T2续抽两张到最右', () => {
    const s = fixture();
    const result = accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state.hand).toEqual(['claw_3','water_veil_1','fire_claw_1','tail_guard_2','claw_1',
      'fire_claw_2','healing_purr_2']);
    expect(result.state.deck[0]).toBe('tail_guard_1');
    expect(result.events.filter(event => event.type === 'CARD_DRAWN').map(event => event.cardId))
      .toEqual(['fire_claw_2','healing_purr_2']);
    expect(ids(result.state)).toEqual(all());
  });
  it('[DECK-03] 满手时每抽一张就立即爆最右，保持原八张', () => {
    const s = partition(fixture(), 8, 4, 0);
    const hand = [...s.hand];
    const result = accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.state.hand).toEqual(hand);
    expect(result.state.discard).toEqual(['water_veil_1','healing_purr_1']);
    const draws = result.events.filter(event => event.type === 'CARD_DRAWN' || event.type === 'CARD_OVERFLOWED');
    expect(draws.map(event => [event.type,event.cardId,event.handSize])).toEqual([
      ['CARD_DRAWN','water_veil_1',9],['CARD_OVERFLOWED','water_veil_1',8],
      ['CARD_DRAWN','healing_purr_1',9],['CARD_OVERFLOWED','healing_purr_1',8],
    ]);
    expect(result.state.stats.overflowCount).toBe(2);
    expect(ids(result.state)).toEqual(all());
  });
  it('[DECK-04] 重洗继续当前洗牌流，恰消耗 n-1 次且不碰伤害流', () => {
    const s = partition(fixture(), 8, 0, 4);
    const before = structuredClone(s);
    let nextState = s.rng.shuffleState;
    for (let i=0;i<3;i++) nextState = mulberry32Next(nextState).state;
    const result = accepted(endTurn(s, RUNTIME_BASELINE));
    expect(eventOf(result.events,'DECK_RESHUFFLED')).toMatchObject({deckCount:4,discardBeforeCount:4});
    expect(result.events.findIndex(event=>event.type==='DECK_RESHUFFLED'))
      .toBeLessThan(result.events.findIndex(event=>event.type==='CARD_DRAWN'));
    expect(result.state.rng.shuffleState).toBe(nextState);
    expect(result.state.rng.damageState).toBe(s.rng.damageState);
    expect(result.state.stats.reshuffleCount).toBe(1);
    expect(result.state.deck.length).toBe(2);
    expect(result.state.discard.length).toBe(2);
    expect(s).toEqual(before);
    expect(ids(result.state)).toEqual(all());
  });
  it('[DECK-04] 洗回一张并立刻爆牌后，第二次抽牌可再次洗回', () => {
    const s = fixture();
    const instances = createCardInstances(RUNTIME_BASELINE);
    // 非标准八张上限夹具，为两次抽牌都耗尽牌库构造单张循环，不运行额外引擎规则。
    s.hand = instances.slice(0,11); s.deck=[]; s.discard=instances.slice(11);
    const result = accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.events.filter(event=>event.type==='DECK_RESHUFFLED')).toHaveLength(2);
    expect(result.events.filter(event=>event.type==='CARD_OVERFLOWED')).toHaveLength(2);
    expect(ids(result.state)).toEqual(all());
  });
  it('[DECK-05/CARD-04] 风刃抽牌前仍在结算区，不会洗回自己', () => {
    const s = fixture();
    s.deck=[]; s.hand=createCardInstances(RUNTIME_BASELINE).filter(id=>id!=='claw_1'); s.discard=['claw_1'];
    const result = accepted(playCard(s,wind, RUNTIME_BASELINE));
    const draws = result.events.filter(event=>event.type==='CARD_DRAWN');
    expect(draws.map(event=>event.cardId)).toEqual(['claw_1']);
    expect(result.events.map(event=>event.type)).toEqual(['CARD_PLAYED','BOSS_DAMAGED','DECK_RESHUFFLED',
      'CARD_DRAWN','CARD_OVERFLOWED','CARD_DISCARDED']);
    expect(result.state.discard.at(-1)).toBe('wind_blade_1');
    expect(result.state.hand).not.toContain('wind_blade_1');
    expect(ids(result.state)).toEqual(all());
  });
  it('[DECK-06] 两堆空时停止本次抽牌，风刃仍正常入弃牌', () => {
    const s = fixture(); s.deck=[]; s.discard=[]; s.hand=createCardInstances(RUNTIME_BASELINE);
    const result = accepted(playCard(s,wind, RUNTIME_BASELINE));
    expect(eventOf(result.events,'DRAW_SKIPPED')).toMatchObject({remainingRequested:1});
    expect(result.events.map(event=>event.type)).toEqual(['CARD_PLAYED','BOSS_DAMAGED','DRAW_SKIPPED','CARD_DISCARDED']);
    expect(result.state.discard).toEqual(['wind_blade_1']);
    expect(ids(result.state)).toEqual(all());
  });
  it('[DECK-06] 回合抽两张但牌/弃牌均空只发一次 DRAW_SKIPPED', () => {
    const s = fixture(); s.deck=[]; s.discard=[]; s.hand=createCardInstances(RUNTIME_BASELINE);
    const result = accepted(endTurn(s, RUNTIME_BASELINE));
    expect(result.events.filter(event=>event.type==='DRAW_SKIPPED')).toHaveLength(1);
    expect(eventOf(result.events,'DRAW_SKIPPED').remainingRequested).toBe(2);
    expect(ids(result.state)).toEqual(all());
  });
  it('[DECK-04] Fisher-Yates 不修改入参数组，空/单张不消耗流', () => {
    const input=Object.freeze(['a','b','c']);
    expect(fisherYates([],20261221)).toEqual({cards:[],state:20261221});
    expect(fisherYates(['a'],20261221)).toEqual({cards:['a'],state:20261221});
    expect(fisherYates(input,20261221).cards).toHaveLength(3);
    expect(input).toEqual(['a','b','c']);
  });
});
