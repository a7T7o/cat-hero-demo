import { describe, expect, it } from 'vitest';
import { createInitialState, endTurn, playCard, previewCard, previewIntent, getLegalActions, getCardDef } from '../../src/domain';
import type { GameState } from '../../src/domain';
import { EFFECTIVE_CONFIG as CFG } from '../../src/data/tuning';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { rulesPages } from '../../src/data/presentation/rulesCards';
import { buildBattleView, intentView, answerHintIds, resultQuote, resultSummary, logGroups, cardShortText, battleFeed } from '../../src/ui/present/views';
import { noPlayableCards } from '../../src/ui/scenes/Battle';
import { COPY } from '../../src/data/presentation/copy';
import { WORLD } from '../../src/data/presentation/world';

function fresh(): GameState { return createInitialState(20261221, 1, CFG); }
function accept(r: { ok: boolean; state: GameState }): GameState { if (!r.ok) throw new Error('rule rejected'); return r.state; }

describe('原题基线意图三态映射（只读）', () => {
  const CFG = RUNTIME_BASELINE;
  const fresh = () => createInitialState(20261221, 1, CFG);
  it('普攻→标题/数字/目标猫与 state.intent 一致', () => {
    const s = fresh();
    const v = intentView(s, previewIntent(s, CFG), CFG);
    expect(v.type).toBe('normal');
    expect(v.title).toBe('普攻');
    expect(v.number).toBe(20);
    expect(v.targetCatId).toBe(s.intent.targetCatId);
    expect(v.targetCatId).toBe('orange');
    expect(v.text).toBe('要打 橘猫');
  });
  it('蓄力→无数字、无目标', () => {
    let s = fresh();
    const nd = getCardDef(s.hand[0]!, CFG);
    const done = accept(endTurn(s, CFG)); // T1 end → T2 charge
    expect(done.intent.turnType).toBe('charge');
    const v = intentView(done, previewIntent(done, CFG), CFG);
    expect(v.type).toBe('charge'); expect(v.title).toBe('上发条'); expect(v.number).toBeNull();
    expect(v.targetCatId).toBeNull(); expect(v.text).toBe('这一响不出手');
  });
  it('重击→45、目标=state.intent.targetCatId、写“要打 某猫”', () => {
    let s = fresh();
    const t2 = accept(endTurn(accept(endTurn(s, CFG)), CFG)); // T2 end → T3 heavy
    expect(t2.intent.turnType).toBe('heavy');
    const v = intentView(t2, previewIntent(t2, CFG), CFG);
    expect(v.title).toBe('重击'); expect(v.number).toBe(45);
    expect(v.targetCatId).toBe(t2.intent.targetCatId);
    expect(v.text).toBe(`要打 ${CFG.cats.find(c => c.id === t2.intent.targetCatId)!.name.includes('橘') ? '橘猫' : CFG.cats.find(c => c.id === t2.intent.targetCatId)!.name.includes('黑') ? '黑猫' : '白猫'}`);
  });
  it('终局后意图显示“本局已结束”', () => {
    let s = fresh();
    // 用合法操作推进到终局：简单用 endTurn 打满 10 响（超时）
    for (let i = 0; i < 10 && s.result === null; i++) s = accept(endTurn(s, CFG));
    expect(s.result).toBe('DEFEAT_TIMEOUT');
    const v = intentView(s, previewIntent(s, CFG), CFG);
    expect(v.title).toBe('本局已结束'); expect(v.number).toBeNull();
  });
});

describe('战场视图与“被盯”标记', () => {
  it('view.cats[x].aimed 只由 intent.targetCatId 决定，且与引擎一致', () => {
    let s = fresh();
    s = accept(endTurn(s, CFG)); s = accept(endTurn(s, CFG)); // T3 heavy
    const v = buildBattleView(s, null, CFG);
    const aimed = (['orange', 'black', 'white'] as const).filter(id => v.cats[id].aimed);
    expect(aimed).toEqual([s.intent.targetCatId!]);
    expect(v.intent.targetCatId).toBe(s.intent.targetCatId);
  });
  it('重击锁定后加盾/治疗不改变连线与标记', () => {
    let s = fresh();
    s = accept(endTurn(s, CFG)); s = accept(endTurn(s, CFG)); // T3 heavy, target locked
    const target = s.intent.targetCatId!;
    const before = buildBattleView(s, null, CFG);
    const shield = s.hand.find(id => getCardDef(id, CFG)!.category === 'shield');
    if (shield) s = accept(playCard(s, { type: 'PLAY_CARD', cardId: shield, targetCatId: target }, CFG));
    const after = buildBattleView(s, null, CFG);
    expect(s.intent.targetCatId).toBe(target);
    expect(after.intent.targetCatId).toBe(target);
    expect(after.cats[target].aimed).toBe(true);
    expect(after.cats[target].aimed).toBe(before.cats[target].aimed);
  });
  it('可化解提示为只读：不改变 state、不改变合法动作集合、仍可忽略它正常出牌', () => {
    let s = fresh();
    s = accept(endTurn(s, CFG)); s = accept(endTurn(s, CFG)); // T3 heavy
    const snap = structuredClone(s);
    const legalBefore = getLegalActions(s, CFG);
    const pv = previewIntent(s, CFG);
    const hints = answerHintIds(s, pv, CFG);
    expect(s).toEqual(snap);
    expect(getLegalActions(s, CFG)).toEqual(legalBefore);
    // 提示只可能是手牌中的护盾/治疗牌，且确实是合法可打的
    for (const id of hints) {
      const def = getCardDef(id, CFG)!;
      expect(['shield', 'heal']).toContain(def.category);
      expect(s.energy).toBeGreaterThanOrEqual(def.cost);
    }
    // 没有自动选牌/自动出牌字段：buildBattleView 保持 selected=null
    const v = buildBattleView(s, null, CFG);
    expect(v.hand.every(h => !h.selected)).toBe(true);
    expect(v.hand.map(h => h.cardId)).toEqual(s.hand);
  });
  it('连击提示：本响 2 张伤害牌且手里仍有可支付伤害牌时出现', () => {
    let s = fresh();
    const dmg = s.hand.filter(id => getCardDef(id, CFG)!.category === 'damage');
    // 起手 3 张伤害（2 爪 +1 火焰? 实际起手 claw_3, fire_claw_1, claw_1）
    expect(dmg.length).toBeGreaterThanOrEqual(2);
    expect(buildBattleView(s, null, CFG).comboHintShow).toBe(false);
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: dmg[0]! }, CFG));
    if (s.phase === 'GAME_OVER') return;
    if (buildBattleView(s, null, CFG).hand.some(h => h.playable && h.category === 'damage')) {
      s = accept(playCard(s, { type: 'PLAY_CARD', cardId: s.hand.find(id => getCardDef(id, CFG)!.category === 'damage')! }, CFG));
    }
    const v = buildBattleView(s, null, CFG);
    if (s.comboCount === 2) {
      expect(v.comboHintShow).toBe(v.hand.some(h => h.playable && h.category === 'damage'));
    }
  });
  it('付不起的牌 playable=false，但仍在手牌视图里（不隐藏）', () => {
    let s = fresh();
    s = { ...s, energy: 1 };
    const v = buildBattleView(s, null, CFG);
    expect(v.hand.length).toBe(s.hand.length);
    for (const h of v.hand) expect(h.playable).toBe(h.cost <= 1);
  });
});

describe('原题基线结算短评与统计只据本局事件', () => {
  const CFG = RUNTIME_BASELINE;
  const fresh = () => createInitialState(20261221, 1, CFG);
  it('超时且打得少 → 慢；超时且打得多 → 几乎；均只引用 stats', () => {
    let s = fresh();
    for (let i = 0; i < 10 && s.result === null; i++) s = accept(endTurn(s, CFG));
    expect(s.result).toBe('DEFEAT_TIMEOUT');
    expect(resultQuote(s)).toBe('打得不够快：它上发条的时候不出手，那是最该抢输出的一响。');
    const fake = structuredClone(s);
    fake.stats.damageDealtToBoss = 215;
    expect(resultQuote(fake)).toBe('只差一口气！十响用完了，它还没倒下。');
    const mid = structuredClone(s); mid.stats.damageDealtToBoss = 150;
    expect(resultQuote(mid)).toBe('第十响钟过了，它的发条又上满了。');
  });
  it('胜利短评按燃烧/连击/快刀匹配，不出现未发生的事', () => {
    const win = structuredClone(fresh());
    win.result = 'VICTORY'; win.phase = 'GAME_OVER'; win.endedOnTurn = 5;
    win.stats.burnDamageDealt = 18;
    expect(resultQuote(win)).toBe('让它一直烧：火顺着发条缝，把劲都泄了。');
    const speed = structuredClone(win);
    speed.stats.burnDamageDealt = 3; speed.stats.playedByName.fire_claw = 1; speed.endedOnTurn = 5;
    expect(resultQuote(speed)).toBe('快刀：炉火还没烧旺，发条就断了。');
  });
  it('resultSummary 引用 stats 与 log 的字段，不创造数值', () => {
    let s = fresh();
    for (let i = 0; i < 10 && s.result === null; i++) s = accept(endTurn(s, CFG));
    const r = resultSummary(s, CFG);
    expect(r.dealt).toBe(s.stats.damageDealtToBoss);
    expect(r.taken).toBe(s.stats.damageTakenHp);
    expect(r.absorbed).toBe(s.stats.shieldAbsorbed);
    expect(r.turn).toBe(s.endedOnTurn);
    expect(r.cats.orange.hp).toBe(s.cats.orange.hp);
  });
  it('战报按响分组且只来自 state.log', () => {
    const s = fresh();
    const g = logGroups(s, CFG);
    expect(g.length).toBeGreaterThan(0);
    expect(g[0]!.title).toMatch(/^第 \d+ 响$/);
    expect(logGroups(s, CFG).length).toBe(g.length);
  });
});

describe('原题基线文案数字与牌表一致、无禁用词', () => {
  const CFG = RUNTIME_BASELINE;
  it('world/copy 不出现内部黑话与禁用词', async () => {
    const { WORLD } = await import('../../src/data/presentation/world');
    const { COPY } = await import('../../src/data/presentation/copy');
    const { RULES_PAGES } = await import('../../src/data/presentation/rulesCards');
    const text = JSON.stringify({ WORLD, COPY, RULES_PAGES });
    for (const banned of ['风铃', '庭院', '构筑', '流派', 'Meta', '闭环', '赋能', '抓手', '锚点', '复盘', 'KPI', '抽卡', '养成']) {
      expect(text.includes(banned), `不应出现：${banned}`).toBe(false);
    }
  });
  it('规则文案中的关键数字与基线一致（20/45/260/27/60/130/30/+5/10）', () => {
    const text = rulesPages(RUNTIME_BASELINE).map(p => [p.heading, p.lead, ...p.notes].join(' ')).join(' | ');
    for (const n of ['260', '20', '45', '27', '60', '130', '30', '多 5 点', '十响']) expect(text.includes(n), `缺少 ${n}`).toBe(true);
    expect(CFG.boss.maxHp).toBe(260);
    expect(CFG.boss.cycle[0]!.damage).toBe(20);
    expect(CFG.boss.cycle[2]!.chargedDamage).toBe(45);
  });
  it('cardShortText 与牌表一致', () => {
    expect(cardShortText('claw', CFG)).toContain('12');
    expect(cardShortText('fire_claw', CFG)).toContain('27');
    expect(cardShortText('heal', CFG)).toBe('');
    expect(cardShortText('healing_purr', CFG)).toContain('回 10');
    expect(cardShortText('miao_descend', CFG)).toContain('45');
  });
});

describe('原题基线规则身份与自动结束/文案回归', () => {
  const CFG = RUNTIME_BASELINE;
  const fresh = () => createInitialState(20261221, 1, CFG);
  it('规则版本 1.0.0：治疗仍按百分比，物理爪击预览与范围文案无拼接硬伤', () => {
    expect(CFG.rulesVersion).toBe('1.0.0');
    expect(CFG.healing.autoTarget).toBe('lowest_hp_ratio_alive');
    expect(CFG.cards.find(c => c.id === 'healing_purr')!.target).toBe('lowest_hp_ratio_alive_auto');
    expect(CFG.cards.find(c => c.id === 'healing_purr')!.healBase).toBe(10);
    expect(COPY.previewClaw).not.toContain('火克风');
    expect(COPY.previewClaw).toContain('物理');
    expect(COPY.previewDamage(12, 11, 13)).toBe('最小 11 · 最大 13');
    expect(COPY.previewDamage(12, 11, 13)).not.toContain('12');
    expect(COPY.ctxTipNormal('orange')).not.toContain('橘猫猫');
    expect(COPY.sumNormal('orange')).not.toContain('橘猫猫');
    expect(COPY.cardMore.water_veil).not.toContain('浇灭火');
  });
  it('noPlayableCards：火籽为 0、或手里只剩付不起的牌时为 true；有可付牌或已结算为 false', () => {
    const s = fresh();
    expect(noPlayableCards(s, CFG)).toBe(false);
    expect(noPlayableCards({ ...s, energy: 0 }, CFG)).toBe(true);
    expect(noPlayableCards({ ...s, energy: 1, hand: ['miao_descend_1'] }, CFG)).toBe(true);
    expect(noPlayableCards({ ...s, energy: 1, hand: ['claw_1'] }, CFG)).toBe(false);
    expect(noPlayableCards({ ...s, energy: 0, hand: [], result: 'VICTORY' }, CFG)).toBe(false);
  });
});

describe('生效配置：意图、牌面、规则页与能量查询', () => {
  it('普攻68/重击45直接映射真实意图，开局Boss290', () => {
    const s = fresh();
    expect(buildBattleView(s, null, CFG).boss).toMatchObject({ hp: 290, maxHp: 290 });
    expect(intentView(s, previewIntent(s, CFG), CFG)).toMatchObject({ number: 68, exp: 66, targetCatId: 'orange' });
    const heavy = accept(endTurn(accept(endTurn(s, CFG)), CFG));
    expect(heavy.intent).toMatchObject({ turnType: 'heavy', baseDamage: 30, actualDamage: 45 });
    expect(intentView(heavy, previewIntent(heavy, CFG), CFG)).toMatchObject({ number: 45, exp: 14, targetCatId: 'orange', wouldDie: true });
  });
  it('规则页使用290/68/30/45、铁尾12、水幕1费10盾与治疗10+2，全部派生自配置', () => {
    const pages = rulesPages(CFG);
    expect(pages[0]!.lead).toContain('290');
    expect(pages[2]!.notes[0]).toContain('普攻 68');
    expect(pages[2]!.notes[0]).toContain('重击基础 30');
    expect(pages[2]!.notes[0]).toContain('蓄力后 45');
    expect(pages[3]!.notes[1]).toContain('铁尾防御花 1 枚火籽，给予 12 护盾');
    expect(pages[3]!.notes[1]).toContain('水幕花 1 枚，给予 10 护盾');
    expect(pages[3]!.notes[2]).toContain('基础回复 10');
    expect(pages[5]!.notes[0]).toContain('290 时严格低于 145');
    expect(cardShortText('tail_guard', CFG)).toBe('给一只猫 +12 壳（上限 30）');
    expect(cardShortText('healing_purr', CFG)).toBe('回 10 命；白猫亮着回 12');
  });
  it('水幕1费：0能量时不可打出、无可出牌；1能量有水幕时可打出不自动结束', () => {
    const s = { ...fresh(), energy: 0 };
    const before = structuredClone(s);
    expect(noPlayableCards(s, CFG)).toBe(true);
    expect(buildBattleView(s, null, CFG).hand.filter(card => card.playable)).toEqual([]);
    expect(noPlayableCards({ ...s, energy: 1 }, CFG)).toBe(false);
    expect(buildBattleView({ ...s, energy: 1 }, null, CFG).hand.filter(card => card.playable).map(card => card.cardId)).toContain('water_veil_1');
    expect(noPlayableCards(s, RUNTIME_BASELINE)).toBe(true);
    expect(noPlayableCards({ ...s, hand: ['claw_1', 'tail_guard_1'] }, CFG)).toBe(true);
    expect(noPlayableCards({ ...s, hand: [] }, CFG)).toBe(true);
    expect(noPlayableCards({ ...s, result: 'VICTORY' }, CFG)).toBe(false);
    expect(s).toEqual(before);
  });
});

describe('战斗信息与规则语义口径回归', () => {
  it('常驻战报覆盖伤害/护盾/治疗/燃烧四类事件', () => {
    let s = fresh();
    const hurt = (id: 'orange' | 'black' | 'white') => ({ ...s.cats[id], hp: 40 });
    s = { ...s, boss: { ...s.boss, hp: 200 }, cats: { orange: hurt('orange'), black: hurt('black'), white: hurt('white') },
      hand: ['fire_claw_1', 'tail_guard_1', 'healing_purr_1'], energy: 3 };
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: 'fire_claw_1' }, CFG));
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: 'tail_guard_1', targetCatId: 'orange' }, CFG));
    s = accept(endTurn(s, CFG)); // 本响末燃烧一跳，随后鼠王行动
    s = accept(playCard(s, { type: 'PLAY_CARD', cardId: 'healing_purr_1' }, CFG));
    const feed = battleFeed(s, CFG, 99).map(l => l.text);
    expect(feed.some(t => t.startsWith('鼠王 −'))).toBe(true);
    expect(feed.some(t => /壳 \d+ → \d+/.test(t))).toBe(true);
    expect(feed.some(t => /命 \d+ → \d+/.test(t))).toBe(true);
    expect(feed.some(t => t.startsWith('燃烧 −'))).toBe(true);
  });
  it('黑猫被动按“目标生命低于一半 +3”表述，不写“全队”', () => {
    expect(WORLD.catPassiveShort.black).toContain('半血以下');
    expect(WORLD.catPassiveShort.black).not.toContain('全队');
    expect(COPY.catPassiveFull('black', RUNTIME_BASELINE)).toContain('不足一半');
    expect(COPY.catPassiveFull('black', RUNTIME_BASELINE)).not.toContain('全队');
    expect('tutorial' in COPY).toBe(false);
    expect('briefing' in COPY).toBe(false);
  });
  it('检视说明引导查看实时数值，规则页保留“重击基础 30、蓄力后 45”，元素提示写“火→风 1.5×”', () => {
    expect(COPY.bossInspect).not.toContain('20');
    expect(rulesPages(CFG)[2]!.notes[0]).toContain('重击基础 30');
    expect(rulesPages(CFG)[2]!.notes[0]).toContain('蓄力后 45');
    expect('tutorial' in COPY).toBe(false); // 不再把完整Boss规则塞进开场教学。
    expect(COPY.elemRuleHint).toContain('火→风 1.5×');
    expect(COPY.elemRuleHint).toContain('更疼');
    expect(COPY.elemRuleTitle).toContain('火→风→水→火');
  });
});
