import { describe, expect, it } from 'vitest';
import { createInitialState, endTurn, playCard, getCardDef } from '../../src/domain';
import type { EngineConfig, GameState } from '../../src/domain';
import { EFFECTIVE_CONFIG as CFG } from '../../src/data/tuning';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { battleFeed, cardKeyNum, cardShortText } from '../../src/ui/present/views';
import { nextIntentHint } from '../../src/ui/scenes/Battle';
import { computeStageScale } from '../../src/ui/stage';
import { COPY } from '../../src/data/presentation/copy';
import { resultBody, renderResult } from '../../src/ui/scenes/Result';
import { renderBattleMobile } from '../../src/ui/scenes/Battle';
import type { AppModel } from '../../src/ui/types';

function fresh(): GameState { return createInitialState(20261221, 1, CFG); }
function accept(r: { ok: boolean; state: GameState }): GameState { if (!r.ok) throw new Error('rule rejected'); return r.state; }
function cloneCfg(): EngineConfig { return JSON.parse(JSON.stringify(CFG)) as EngineConfig; }

describe('牌面短效果与醒目数字：从配置派生', () => {
  it('原题基线七种牌的牌面文案（运行时规则1.0.0）', () => {
    const CFG = RUNTIME_BASELINE;
    expect(cardShortText('claw', CFG)).toBe('物理 ×1.0 = 12 点');
    expect(cardShortText('tail_guard', CFG)).toBe('给一只猫 +12 壳（上限 30）');
    expect(cardShortText('fire_claw', CFG)).toBe('火克风 ×1.5 = 27 点');
    expect(cardShortText('wind_blade', CFG)).toBe('同属 ×1.0 = 10 点');
    expect(cardShortText('water_veil', CFG)).toBe('护盾 +10 · 清除燃烧');
    expect(cardShortText('healing_purr', CFG)).toBe('回 10 命；白猫亮着回 12');
    expect(cardShortText('miao_descend', CFG)).toBe('火克风 ×1.5 = 45 点；有火 60');
  });
  it('调参后卡面/数字跟随配置（伤害、护盾上限、治疗、白猫加成）', () => {
    const c = cloneCfg();
    const set = (id: string, patch: Record<string, number>) => {
      const card = c.cards.find(x => x.id === id) as unknown as Record<string, number>;
      Object.assign(card, patch);
    };
    set('fire_claw', { damageBase: 20 });
    set('tail_guard', { shieldBase: 14 });
    set('water_veil', { shieldBase: 8 });
    set('healing_purr', { healBase: 11, whiteBonus: 3 });
    set('miao_descend', { damageBase: 38, conditionalBaseBonus: 12 });
    (c.shield as unknown as { perCatCap: number }).perCatCap = 36;
    expect(cardShortText('fire_claw', c)).toBe('火克风 ×1.5 = 30 点');
    expect(cardShortText('tail_guard', c)).toBe('给一只猫 +14 壳（上限 36）');
    expect(cardShortText('water_veil', c)).toBe('护盾 +8 · 清除燃烧');
    expect(cardShortText('healing_purr', c)).toBe('回 11 命；白猫亮着回 14');
    expect(cardShortText('miao_descend', c)).toBe('火克风 ×1.5 = 57 点；有火 75');
    expect(cardKeyNum('tail_guard', false, c)).toBe('盾14');
    expect(cardKeyNum('healing_purr', false, c)).toBe('+11');
    expect(cardKeyNum('miao_descend', false, c)).toBe('57');
    expect(cardKeyNum('miao_descend', true, c)).toBe('75');
    expect(cardKeyNum('claw', false, CFG)).toBe('12');
    expect(cardKeyNum('water_veil', false, CFG)).toBe('盾10');
  });
});

describe('原题基线常驻战报 battleFeed', () => {
  const CFG = RUNTIME_BASELINE;
  const fresh = () => createInitialState(20261221, 1, CFG);
  it('limit ≤ 0 返回空数组；limit 1/2 只取末尾且不改原 state', () => {
    const s = fresh();
    const after = endTurn(s, CFG).state;
    const len0 = after.log.length;
    expect(battleFeed(after, CFG, 0)).toEqual([]);
    expect(battleFeed(after, CFG, -3)).toEqual([]);
    const l1 = battleFeed(after, CFG, 1);
    const l2 = battleFeed(after, CFG, 2);
    const all = battleFeed(after, CFG, 99);
    expect(all).toHaveLength(2); // 缩略战报合并重复的 Boss 原伤害，留下实际受击结果与新回合。
    expect(all[0]!.text).toContain('掉 18 命');
    expect(all[1]!.text).toContain('补充 3 枚火籽');
    expect(l1.length).toBe(1);
    expect(l2.length).toBe(2);
    expect(l2).toEqual(all.slice(-2));
    expect(after.log.length).toBe(len0);
  });
});

describe('原题基线意图牌“下一响”预告与第 10 响终局', () => {
  const CFG = RUNTIME_BASELINE;
  const fresh = () => createInitialState(20261221, 1, CFG);
  it('第 1 响普攻 → 预告上发条；第 2 响蓄力 → 预告重击 45；第 3 响重击 → 预告普攻 20', () => {
    const s1 = fresh();
    expect(nextIntentHint(s1, CFG)).toBe('上发条 · 不打人');
    expect(nextIntentHint(s1, CFG)).not.toContain('这一响');
    const s2 = endTurn(s1, CFG).state;
    expect(s2.intent.turnType).toBe('charge');
    expect(nextIntentHint(s2, CFG)).toBe('重击 45 · 打当前命最少的猫');
    const s3 = endTurn(s2, CFG).state;
    expect(s3.intent.turnType).toBe('heavy');
    expect(nextIntentHint(s3, CFG)).toBe('普攻 20 · 打当前命最多的猫');
  });
  it('第 10 响不再承诺有“下一响”，改为终局提示', () => {
    const s10 = { ...fresh(), turn: 10 };
    expect(nextIntentHint(s10, CFG)).toBe(COPY.intent.nextFinal);
    expect(COPY.intent.finalLabel).not.toBe(COPY.intent.nextLabel);
  });
});

describe('生效配置：牌面、战报与下一回合预告', () => {
  it('七牌数值全部保留题面原值，与基线一致', () => {
    expect(CFG.cards.map(card => card.cost)).toEqual([1, 1, 2, 1, 1, 1, 3]);
    expect(cardShortText('claw', CFG)).toBe('物理 ×1.0 = 12 点');
    expect(cardShortText('tail_guard', CFG)).toBe('给一只猫 +12 壳（上限 30）');
    expect(cardShortText('fire_claw', CFG)).toBe('火克风 ×1.5 = 27 点');
    expect(cardShortText('wind_blade', CFG)).toBe('同属 ×1.0 = 10 点');
    expect(cardShortText('water_veil', CFG)).toBe('护盾 +10 · 清除燃烧');
    expect(cardShortText('healing_purr', CFG)).toBe('回 10 命；白猫亮着回 12');
    expect(cardShortText('miao_descend', CFG)).toBe('火克风 ×1.5 = 45 点；有火 60');
    expect(cardKeyNum('tail_guard', false, CFG)).toBe('盾12');
    expect(cardKeyNum('healing_purr', false, CFG)).toBe('+10');
  });
  it('无盾普攻掉66命，预告重击45，重击后预告下一轮普攻68', () => {
    const s2 = accept(endTurn(fresh(), CFG));
    expect(battleFeed(s2, CFG, 99)[0]!.text).toContain('掉 66 命');
    expect(nextIntentHint(s2, CFG)).toBe('重击 45 · 打当前命最少的猫');
    const s3 = accept(endTurn(s2, CFG));
    expect(nextIntentHint(s3, CFG)).toBe('普攻 68 · 打当前命最多的猫');
  });
});

describe('桌面/平板缩放 computeStageScale', () => {
  it('标准 16:9 与常见 16:10 逻辑高保持 720（--stage-dy 为 0）', () => {
    for (const [w, h] of [[1280, 720], [1920, 1080], [1366, 768], [1440, 900], [1120, 800], [1024, 768]] as const) {
      const sc = computeStageScale(w, h);
      expect(sc.logicalH, `${w}x${h}`).toBeLessThanOrEqual(720.01);
      expect(sc.logicalH, `${w}x${h}`).toBeGreaterThanOrEqual(719.99);
    }
  });
  it('竖屏平板逻辑高变长（角色组居中用的 arenaH > 364）', () => {
    for (const [w, h, dy] of [[768, 1024, 184], [800, 937, 124], [1094, 1282, 125]] as const) {
      const sc = computeStageScale(w, h);
      const arenaH = sc.logicalH - 48 - 46 - 204 - 58;
      expect(Math.round((arenaH - 262) / 2), `${w}x${h}`).toBe(dy);
      expect(sc.mode).toBe('tablet');
    }
  });
  it('矮窗口/宽平板等比缩小，不再压扁战场（逻辑高不低于约 707）', () => {
    for (const [w, h] of [[1024, 600], [800, 600], [1024, 460], [1024, 300]] as const) {
      const sc = computeStageScale(w, h);
      expect(sc.mode).toBe('tablet');
      expect(sc.logicalH, `${w}x${h}`).toBeGreaterThanOrEqual(707);
    }
  });
});

describe('结算胜负字样', () => {
  it('三种终态都写明胜/负：胜利=试炼通过·胜；全灭/超时=试炼失败·负', () => {
    expect(COPY.resultRibbon.VICTORY).toBe('试 炼 通 过');
    expect(COPY.resultSeal.VICTORY).toBe('胜');
    for (const k of ['DEFEAT_WIPE', 'DEFEAT_TIMEOUT'] as const) {
      expect(COPY.resultRibbon[k]).toBe('试 炼 失 败');
      expect(COPY.resultSeal[k]).toBe('负');
    }
  });
});

describe('结算页渲染级回归', () => {
  function model(result: 'VICTORY' | 'DEFEAT_WIPE' | 'DEFEAT_TIMEOUT') {
    const base = fresh();
    const down = result === 'DEFEAT_WIPE';
    const state = {
      ...base, result, endedOnTurn: result === 'VICTORY' ? 9 : 10,
      boss: { ...base.boss, hp: result === 'VICTORY' ? 0 : base.boss.hp },
      cats: down
        ? { orange: { ...base.cats.orange, hp: 0, alive: false }, black: { ...base.cats.black, hp: 0, alive: false }, white: { ...base.cats.white, hp: 0, alive: false } }
        : base.cats,
    } as GameState;
    return { game: state, display: state, config: CFG, confirmEnd: false } as unknown as AppModel;
  }
  it('胜利：飘带「试 炼 通 过」+ 印章「胜」，回合/造成/承受/剩余血量四要素在位，旧字「试 炼 结 束」「憾」不出现', () => {
    const html = renderResult(model('VICTORY'));
    expect(html).toContain(COPY.resultRibbon.VICTORY);
    expect(html).toContain('r-seal" aria-hidden="true">胜<');
    expect(html).toContain('data-result="VICTORY"');
    expect(html).toContain(COPY.resultEndedLabel);
    expect(html).toContain(COPY.resultDealtLabel);
    expect(html).toContain(COPY.resultTakenLabel);
    expect(html).toContain(COPY.resultCatsLabel);
    expect(html).toContain(COPY.resultRemainLabel);
    expect(html).toContain('剩余血量');
    expect(html).not.toContain('试 炼 结 束');
    expect(html).not.toContain('憾');
  });
  it.each(['VICTORY', 'DEFEAT_WIPE', 'DEFEAT_TIMEOUT'] as const)('%s 的结算首次渲染即可重开/回前庭', result => {
    const m=model(result);
    const html=renderResult(m);
    expect(html).toContain('class="resultwrap');
    expect(html).toMatch(/<button[^>]+data-action="result-again"[^>]*>/);
    expect(html).toMatch(/<button[^>]+data-action="result-forecourt"[^>]*>/);
    expect(html).not.toContain('disabled');
  });
  it('全灭与超时：飘带「试 炼 失 败」+ 印章「负」', () => {
    for (const k of ['DEFEAT_WIPE', 'DEFEAT_TIMEOUT'] as const) {
      const html = resultBody(model(k));
      expect(html).toContain(COPY.resultRibbon[k]);
      expect(html).toContain('r-seal" aria-hidden="true">负<');
      expect(html).toContain(`data-result="${k}"`);
      expect(html).not.toContain('试 炼 结 束');
      expect(html).not.toContain('憾');
    }
  });
});

describe('战斗屏共用模板中的常驻战报', () => {
  it('手机方向仍保留独立可滚动战报区域', () => {
    let s = fresh();
    const cheap = s.hand.filter(id => getCardDef(id, CFG)!.category === 'damage' && getCardDef(id, CFG)!.cost === 1).slice(0, 2);
    for (const id of cheap) s = accept(playCard(s, { type: 'PLAY_CARD', cardId: id }, CFG));
    expect(s.comboCount).toBe(2);
    s = { ...s, energy: 3 }; // 保证手里还有付得起的伤害牌，连击提示成立（渲染只读）
    const model = { game: s, display: s, config: CFG, confirmEnd: false, selected: null, targetCat: null, animating: false, lesson: { active:null, seen:[], queue:[], disabled:false, guidedStep:null }, overlay: null, scene: 'battle', shaking: false, bossDead: false, catFlash: {}, catHit: null, prefs: { sound: false, reduced: false, flash: false, remindEnd: true }, lastReturn: null, float: null, caption: '', captionKey: 0, lastBossHit: null, bossGhost: null, endBanner: null, bossHit: false, bossCharge: false, bossHeavy: false, bossEye: null, flashing: false, feedback: '', busyLabel: '' } as unknown as AppModel;
    const html = renderBattleMobile(model);
    expect(html).toContain('class="battle-log"');
    expect(html).toContain('class="log-scroll"');
    expect(html).not.toContain('hn-feed');
  });
});
