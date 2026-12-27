import { describe, expect, it } from 'vitest';
import { createInitialState, endTurn, playCard, getCardDef } from '../../src/domain';
import { EFFECTIVE_CONFIG as CFG } from '../../src/data/tuning';
import { endTurnStages, playDurationMs, endTurnDurationMs, FX_MS, playVisibleEvents } from '../../src/ui/fx/queue';

function accept(r: { ok: boolean; state: any }): any { if (!r.ok) throw new Error('rejected'); return r.state; }

describe('演出演出时长预算', () => {
  it('普通命中 ≤450ms；喵神/连击 ≤900ms', () => {
    expect(playDurationMs('claw', 0)).toBeLessThanOrEqual(450);
    expect(playDurationMs('fire_claw', 0)).toBeLessThanOrEqual(450);
    expect(playDurationMs('wind_blade', 0)).toBeLessThanOrEqual(450);
    expect(playDurationMs('claw', 5)).toBeLessThanOrEqual(900);
    expect(playDurationMs('miao_descend', 0)).toBeLessThanOrEqual(900);
  });
  it('结束回合总时长 1.2–2.0s', () => {
    for (const burn of [false, true]) for (const t of ['normal','charge','heavy'] as const) for (const down of [false, true]) {
      const ms = endTurnDurationMs(burn, t, down);
      expect(ms).toBeGreaterThanOrEqual(FX_MS.endTurnBudgetMin);
      expect(ms).toBeLessThanOrEqual(FX_MS.endTurnBudgetMax);
    }
  });
});

describe('演出事件→阶段映射不改事件顺序', () => {
  it('endTurn：先燃烧、再 Boss 行动、再终局', () => {
    let s = createInitialState(20261221, 1, CFG);
    // 打出火焰爪使其燃烧（起手有 fire_claw_1）
    const fc = s.hand.find(id => getCardDef(id, CFG)!.id === 'fire_claw')!;
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: fc }, CFG));
    const res = endTurn(s, CFG);
    if (!res.ok) throw new Error('end rejected');
    const stages = endTurnStages(res.events);
    const kinds = stages.map(x => x.kind);
    expect(kinds[0]).toBe('burn_tick');
    expect(kinds).toContain('boss_normal');
    const burnIdx = kinds.indexOf('burn_tick');
    const actIdx = kinds.indexOf('boss_normal');
    expect(burnIdx).toBeLessThan(actIdx);
  });
  it('charges 阶段含 boss_charge，并标注 560ms', () => {
    let s = createInitialState(20261221, 1, CFG);
    s = accept(endTurn(s, CFG));
    const res = endTurn(s, CFG);
    if (!res.ok) throw new Error('end rejected');
    const st = endTurnStages(res.events).find(x => x.kind === 'boss_charge');
    expect(st).toBeTruthy();
    expect(st!.ms).toBe(FX_MS.bossCharge);
  });
  it('燃烧击杀时不含 boss_normal/heavy（终局先到）', () => {
    let s = createInitialState(20261221, 1, CFG);
    // 用合法操作把 Boss 打到 ≤3 并带燃烧：这里用直接构造的合法前置状态（仅测试数据）
    s = { ...s, boss: { ...s.boss, hp: 2, burningTicks: 1 }, phase: 'PLAYER_ACTION' };
    const res = endTurn(s, CFG);
    if (!res.ok) throw new Error('end rejected');
    const kinds = endTurnStages(res.events).map(x => x.kind);
    expect(kinds).toContain('burn_tick');
    expect(kinds).toContain('game_end');
    expect(kinds).not.toContain('boss_normal');
    expect(kinds).not.toContain('boss_heavy');
  });
  it('playVisibleEvents 只挑可见事件，不重算', () => {
    const s = createInitialState(20261221, 1, CFG);
    const fc = s.hand.find(id => getCardDef(id, CFG)!.id === 'fire_claw')!;
    const res = playCard(s, { type: 'PLAY_CARD', cardId: fc }, CFG);
    if (!res.ok) throw new Error('rejected');
    const vis = playVisibleEvents(res.events);
    expect(vis.some(e => e.type === 'BOSS_DAMAGED')).toBe(true);
    expect(vis.some(e => e.type === 'BURN_APPLIED')).toBe(true);
    expect(vis.every(e => e.type !== 'CARD_PLAYED')).toBe(true);
  });
});
