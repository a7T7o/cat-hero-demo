import { describe, expect, it } from 'vitest';
import { createInitialState, endTurn, playCard, getCardDef, getLegalActions } from '../../src/domain';
import type { GameState } from '../../src/domain';
import { EFFECTIVE_CONFIG as CFG } from '../../src/data/tuning';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { routeTagsOf } from '../../src/ui/present/routeTag';
import { buildBattleView, resultSummary } from '../../src/ui/present/views';

function accept(r: { ok: boolean; state: GameState }): GameState { if (!r.ok) throw new Error('rejected'); return r.state; }

describe('路线标签只读派生', () => {
  it('开局没有出过牌，不加任何标签', () => {
    const s = createInitialState(20261221, 1, CFG);
    expect(routeTagsOf(s, CFG)).toEqual([]);
  });
  it('壳真的挡过伤害才出“铁壁磨血”，数值来自 stats.shieldAbsorbed', () => {
    let s = createInitialState(20261221, 1, CFG);
    const shield = s.hand.find(id => getCardDef(id, CFG)!.category === 'shield')!;
    const target = s.intent.targetCatId!;
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: shield, targetCatId: target }, CFG));
    s = accept(endTurn(s, CFG));
    expect(s.stats.shieldAbsorbed).toBeGreaterThan(0);
    const tags = routeTagsOf(s, CFG);
    const brace = tags.find(t => t.key === 'brace');
    expect(brace).toBeTruthy();
    expect(brace!.text).toContain(String(s.stats.shieldAbsorbed));
  });
  it('火焰爪 + 燃烧跳伤害后出“双火引爆”', () => {
    let s = createInitialState(20261221, 1, CFG);
    const fc = s.hand.find(id => getCardDef(id, CFG)!.id === 'fire_claw')!;
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: fc }, CFG));
    s = accept(endTurn(s, CFG));
    expect(s.stats.burnDamageDealt).toBeGreaterThan(0);
    const burn = routeTagsOf(s, CFG).find(t => t.key === 'burn');
    expect(burn).toBeTruthy();
    expect(burn!.text).toContain(String(s.stats.burnDamageDealt));
  });
  it('原题基线：治愈呼噜真的回了命才出“控牌保灯”', () => {
    const CFG = RUNTIME_BASELINE;
    let s = createInitialState(20261221, 1, CFG);
    // 连续结束三响直到重击落下，黑猫掉到 15 命；此时治愈呼噜能实际回命。
    for (let i = 0; i < 3; i++) s = accept(endTurn(s, CFG));
    const heal = s.hand.find(id => getCardDef(id, CFG)!.category === 'heal')!;
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: heal }, CFG));
    expect(s.stats.healingDone).toBeGreaterThan(0);
    const keep = routeTagsOf(s, CFG).find(t => t.key === 'keepalive');
    expect(keep).toBeTruthy();
    expect(keep!.text).toContain(String(s.stats.healingDone));
  });
  it('原题基线：奶过但已有猫灯灭时，不出“控牌保灯/三盏灯都亮着”', () => {
    const CFG = RUNTIME_BASELINE;
    let s = createInitialState(20261221, 1, CFG);
    for (let i = 0; i < 3; i++) s = accept(endTurn(s, CFG));
    const heal = s.hand.find(id => getCardDef(id, CFG)!.category === 'heal')!;
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: heal }, CFG));
    expect(routeTagsOf(s, CFG).some(t => t.key === 'keepalive')).toBe(true);
    const down = structuredClone(s);
    down.cats.black.alive = false; down.cats.black.hp = 0;
    down.result = 'VICTORY'; down.phase = 'GAME_OVER'; down.endedOnTurn = 9;
    expect(routeTagsOf(down, CFG).some(t => t.key === 'keepalive')).toBe(false);
  });
  it('首回合受伤后实际治疗12命，三猫存活才显示保灯标签', () => {
    let s = accept(endTurn(createInitialState(20261221, 1, CFG), CFG));
    expect(s.cats.orange.hp).toBe(14);
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: 'healing_purr_2', targetCatId: 'orange' }, CFG));
    expect(s.stats.healingDone).toBe(12);
    expect(s.cats.orange.hp).toBe(26);
    expect(routeTagsOf(s, CFG).find(tag => tag.key === 'keepalive')?.text).toContain('12');
    const down = structuredClone(s);
    down.cats.black.hp = 0; down.cats.black.alive = false;
    expect(routeTagsOf(down, CFG).some(tag => tag.key === 'keepalive')).toBe(false);
  });
  it('标签只读：不改变 state、不改变合法动作；且结算摘要与战场视图引用同一份标签', () => {
    let s = createInitialState(20261221, 1, CFG);
    const shield = s.hand.find(id => getCardDef(id, CFG)!.category === 'shield')!;
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: shield, targetCatId: s.intent.targetCatId! }, CFG));
    s = accept(endTurn(s, CFG));
    const snap = structuredClone(s);
    const legalBefore = getLegalActions(s, CFG);
    const tags = routeTagsOf(s, CFG);
    expect(s).toEqual(snap);
    expect(getLegalActions(s, CFG)).toEqual(legalBefore);
    expect(buildBattleView(s, null, CFG).routeTags).toEqual(tags);
    expect(resultSummary(s, CFG).routeTags).toEqual(tags);
  });
});
