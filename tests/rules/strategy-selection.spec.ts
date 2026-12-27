import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { DEFAULT_SEED } from '../../src/data/baseline';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { createCardInstances, createInitialState, previewCard, previewIntent } from '../../src/domain';
import type { CardPreview, CatId, Command, EngineConfig, GameState, LegalAction } from '../../src/domain';
import * as domain from '../../src/domain';
import { STRATEGIES, chooseAction, getCandidates } from '../../src/sim/strategies';

// 以下均为人为构造的单步决策夹具（用于验证策略规则分支），不是 sample/holdout 模拟统计。
const CFG: EngineConfig = RUNTIME_BASELINE;
function fixture(hand: string[], edit?: (s: GameState) => void): GameState {
  const state = structuredClone(createInitialState(DEFAULT_SEED, 1, CFG));
  state.hand = [...hand]; state.deck = createCardInstances(CFG).filter(id => !hand.includes(id)); state.discard = [];
  edit?.(state); return state;
}
function intent(s: GameState, type: 'normal' | 'heavy' | 'charge', target: CatId | null, damage = type === 'normal' ? 68 : type === 'heavy' ? 45 : 0): void {
  s.intent = { turnType: type, label: type === 'normal' ? '普攻' : type === 'heavy' ? '重击' : '蓄力', baseDamage: type === 'heavy' ? 30 : damage,
    actualDamage: damage, targetCatId: target, revealedAtTurn: s.turn };
}
function chooseAll(s: GameState): Command[] { return STRATEGIES.map(strategy => chooseAction(s, strategy, CFG)); }
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') { Object.freeze(value); for (const child of Object.values(value)) freeze(child); }
  return value;
}
afterEach(() => vi.restoreAllMocks());

describe('[SIM-01/02] 三策略独立选择夹具（第一性原理：净生命、斩杀、组合伤害与攻防分工）', () => {
  it('黑猫 HP40 无盾吃重击45：奶到52能救命，均衡/生存先奶；纯攻不奶', () => {
    const s = fixture(['miao_descend_1', 'healing_purr_1'], s => { s.cats.black.hp = 40; intent(s, 'heavy', 'black'); });
    const heal = getCandidates(s, CFG).find(c => c.action.cardId === 'healing_purr_1' && c.action.targetCatId === 'black')!;
    expect(heal.canPreventDeath).toBe(true);
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'healing_purr_1', targetCatId: 'black' });
    expect(chooseAction(s, 'survival', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'healing_purr_1', targetCatId: 'black' });
    expect(chooseAction(s, 'aggressive', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'miao_descend_1' });
  });
  it('净生命口径：HP10 吃 68 叠 12 盾后承伤 54 仍会倒，不能误判为“能救命”（ preventedLoss=0, canPreventDeath=false ）', () => {
    const s = fixture(['miao_descend_1', 'healing_purr_1', 'tail_guard_1'], s => { s.cats.orange.hp = 10; intent(s, 'normal', 'orange'); });
    const tail = getCandidates(s, CFG).find(c => c.action.cardId === 'tail_guard_1' && c.action.targetCatId === 'orange')!;
    expect(tail).toMatchObject({ effectiveAmount: 12, preventedLoss: 0, canPreventDeath: false });
    for (const strategy of ['balanced', 'survival'] as const) {
      expect(chooseAction(s, strategy, CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'healing_purr_1', targetCatId: 'orange' });
    }
  });
  it('黑猫 HP52 吃重击45不会倒，铁尾与奶都不算救命；均衡只铺1张1费盾防跌破血线、不乱奶，纯攻只输出', () => {
    const s = fixture(['claw_1', 'healing_purr_1', 'tail_guard_1'], s => { s.cats.black.hp = 52; intent(s, 'heavy', 'black'); });
    expect(getCandidates(s, CFG).every(c => !c.canPreventDeath)).toBe(true);
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'tail_guard_1', targetCatId: 'black' });
    expect(chooseAction(s, 'survival', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'tail_guard_1', targetCatId: 'black' });
    expect(chooseAction(s, 'aggressive', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'claw_1' });
  });
  it('重击压血线保护：被锁黑猫 HP55 吃45后剩10(<25%最大生命15)时，均衡先铺1张1费盾再输出', () => {
    const s = fixture(['tail_guard_1', 'claw_1'], s => { s.cats.black.hp = 55; intent(s, 'heavy', 'black'); });
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'tail_guard_1', targetCatId: 'black' });
    expect(chooseAction(s, 'aggressive', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'claw_1' });
  });
  it('组合伤害优先于单卡费效比：3能量可打“火爪+爪击”时先挂燃烧打火爪，不先打1费爪击留手', () => {
    const s = fixture(['claw_1', 'fire_claw_1'], s => { s.energy = 3; });
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'fire_claw_1' });
  });
  it('燃烧联动：Boss 已挂燃烧时均衡优先用“喵神降临”吃 +10 基础引爆', () => {
    const s = fixture(['claw_1', 'fire_claw_1', 'miao_descend_1'], s => { s.boss.burningTicks = 2; s.energy = 3; });
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'miao_descend_1' });
  });
  it('斩杀优先：Boss 残血可直接被本回合伤害收掉时不浪费能量做防护', () => {
    const s = fixture(['claw_1', 'tail_guard_1'], s => { s.boss.hp = 10; s.energy = 3; s.cats.black.hp = 20; intent(s, 'heavy', 'black'); });
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'claw_1' });
  });
  it('纯攻对照 aggressive 严格零盾零奶：无伤害牌时直接结束回合，有伤害牌时只出伤害牌', () => {
    const noDmg = fixture(['tail_guard_1', 'healing_purr_1'], s => { s.cats.black.hp = 15; });
    expect(chooseAction(noDmg, 'aggressive', CFG)).toEqual({ type: 'END_TURN' });
    const mix = fixture(['tail_guard_1', 'healing_purr_1', 'claw_1'], s => { s.cats.black.hp = 15; });
    expect(chooseAction(mix, 'aggressive', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'claw_1' });
  });
  it('均衡无伤害牌且非重击锁定时只在普攻回合给被锁目标补有效盾；满盾不空叠', () => {
    const s = fixture(['tail_guard_1']);
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'tail_guard_1', targetCatId: 'orange' });
    s.cats.orange.shield = 30;
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'END_TURN' });
  });
  it('蓄力回合没有锁定目标：均衡不空铺盾、不乱奶，结束回合攒能量等重击', () => {
    const s = fixture(['tail_guard_1', 'healing_purr_1'], s => { s.turn = 2; intent(s, 'charge', null); });
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'END_TURN' });
    expect(chooseAction(s, 'aggressive', CFG)).toEqual({ type: 'END_TURN' });
  });
  it('满血满盾时不打出零收益奶盾', () => {
    const s = fixture(['healing_purr_1', 'water_veil_1', 'tail_guard_1'], s => {
      for (const cat of Object.values(s.cats)) cat.shield = 30;
      s.energy = 1; // 避免能量足够时不触发任何分支的歧义
    });
    expect(chooseAction(s, 'balanced', CFG)).toEqual({ type: 'END_TURN' });
    expect(chooseAction(s, 'aggressive', CFG)).toEqual({ type: 'END_TURN' });
  });
  it('治疗可指定任意活猫：均衡救命时指定被锁的残血猫，而非血量比最低的另一只', () => {
    const s = fixture(['healing_purr_1', 'claw_1'], s => {
      s.cats.orange.hp = 75; // 血比 93.75% 高于黑猫，但非锁定目标
      s.cats.black.hp = 12;  // 血比 20% 更低
      intent(s, 'heavy', 'orange');
      s.cats.orange.hp = 55; // 橘55吃45剩10不死，改用黑被锁场景见下
    });
    // 用黑被锁、橘血比更低的夹具：
    const s2 = fixture(['healing_purr_1', 'claw_1'], st => {
      st.cats.black.hp = 40; st.cats.orange.hp = 20; intent(st, 'heavy', 'black');
    });
    expect(chooseAction(s2, 'balanced', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'healing_purr_1', targetCatId: 'black' });
    expect(s).toBeTruthy();
  });

  it('不可支付/无手牌/非行动阶段/终局：不选择非法命令', () => {
    const s = fixture(['miao_descend_1'], s => { s.energy = 2; });
    for (const cmd of chooseAll(s)) expect(cmd).toEqual({ type: 'END_TURN' });
    s.energy = 3; s.phase = 'END_TURN';
    for (const cmd of chooseAll(s)) expect(cmd).toEqual({ type: 'END_TURN' });
    s.phase = 'GAME_OVER'; s.result = 'DEFEAT_TIMEOUT'; s.endedOnTurn = 10;
    for (const cmd of chooseAll(s)) expect(cmd).toEqual({ type: 'END_TURN' });
  });
  it('不变性：同公开状态重复调用一致，不修改冻结入参；改seed/deck/discard/rng无影响', () => {
    const s = fixture(['tail_guard_2', 'claw_2', 'healing_purr_1', 'wind_blade_1'], s => { s.cats.black.hp = 30; s.comboCount = 2; });
    const before = structuredClone(s), hiddenChanged = structuredClone(s);
    hiddenChanged.seed = 7; hiddenChanged.deck.reverse(); hiddenChanged.discard = ['miao_descend_1'];
    hiddenChanged.rng = { shuffleState: 0xffffffff, damageState: 0 };
    freeze(s);
    for (const strategy of STRATEGIES) {
      const a = chooseAction(s, strategy, CFG);
      expect(chooseAction(s, strategy, CFG)).toEqual(a);
      expect(chooseAction(hiddenChanged, strategy, CFG)).toEqual(a);
      const guarded = new Proxy(s, { get(target, key, receiver) {
        if (['seed', 'deck', 'discard', 'rng'].includes(String(key))) throw new Error(`策略偷读隐藏字段 ${String(key)}`);
        return Reflect.get(target, key, receiver);
      } });
      expect(chooseAction(guarded, strategy, CFG)).toEqual(a);
    }
    expect(s).toEqual(before);
  });
  it('策略源码不使用时间/DOM/随机/牌定义对象，也不直接读取隐藏字段', () => {
    const source = readFileSync(new URL('../../src/sim/strategies.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/Math\.random|Date\.now|new\s+Date|performance\.|\bwindow\b|\bdocument\b|localStorage|\bfetch\s*\(/);
    expect(source).not.toMatch(/state\s*(?:\.\s*(?:seed|deck|discard|rng)\b|\[\s*['"](?:seed|deck|discard|rng)['"]\s*\])/);
    expect(source).not.toMatch(/\bgetCardDef\b|(?:config|configuration)\.cards/);
  });
});

describe('[SIM-02] 仅查询返回夹具的排序与合法性边界（不改领域规则）', () => {
  function damage(cardId: string, type: 'claw' | 'fire_claw' | 'wind_blade', cost: number, total: number): Extract<CardPreview, { kind: 'damage' }> {
    return { legal: true, cardId, cardType: type, category: 'damage', kind: 'damage', cost, targetCatId: null,
      base: total, min: total, max: total, expected: { base: total, element: 'physical', elemNum: 1, elemDen: 1, pct: 100, exactNumerator: total * 100, exactDenominator: 100, roundedBase: total, blackBonus: 0, comboBonus: 0, total },
      minBreakdown: {} as never, maxBreakdown: {} as never, blackBonus: 0, comboBonus: 0, burnWillApply: false, burnIncrement: 0, drawCount: 0, conditions: [] };
  }
  function mockCandidates(entries: { action: LegalAction; preview: CardPreview }[]): void {
    vi.spyOn(domain, 'getLegalActions').mockReturnValue(entries.map(c => c.action).reverse());
    vi.spyOn(domain, 'previewCard').mockImplementation((_s, id, target) => entries.find(c => c.action.cardId === id && c.action.targetCatId === target)!.preview);
  }
  it('纯攻同分决胜：先比费效比/输出，再比费用、牌表顺序与手牌位置，不依赖 getLegalActions 枚举顺序', () => {
    const s = fixture(['claw_2', 'claw_1']);
    const entries = [
      { action: { cardId: 'claw_2' }, preview: damage('claw_2', 'claw', 1, 20) },
      { action: { cardId: 'claw_1' }, preview: damage('claw_1', 'claw', 1, 20) },
    ];
    mockCandidates(entries);
    // getCandidates 内 handIndex 记录 s.hand 中的真实位置（claw_2 在 index 0）
    expect(chooseAction(s, 'aggressive', CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'claw_2' });
  });
  it('即使 getLegalActions 错列动作，preview legal:false 也必须过滤', () => {
    const s = fixture(['claw_1', 'fire_claw_1']);
    mockCandidates([{ action: { cardId: 'fire_claw_1' }, preview: { legal: false, error: { code: 'INSUFFICIENT_ENERGY', message: '测试夹具：无效' } } },
      { action: { cardId: 'claw_1' }, preview: damage('claw_1', 'claw', 1, 12) }]);
    for (const strategy of STRATEGIES) expect(chooseAction(s, strategy, CFG)).toEqual({ type: 'PLAY_CARD', cardId: 'claw_1' });
  });
});
