import { getLegalActions, previewCard, previewIntent } from '../domain';
import type { CardPreview, CatId, Command, EngineConfig, GameState, LegalAction } from '../domain';

export const STRATEGY_SPEC_VERSION = '1.0';
export const STRATEGIES = ['balanced', 'aggressive', 'survival'] as const;
export type StrategyId = typeof STRATEGIES[number];

const catOrder: CatId[] = ['orange', 'black', 'white'];
const cardOrder = ['claw', 'tail_guard', 'fire_claw', 'wind_blade', 'water_veil', 'healing_purr', 'miao_descend'];

export interface Candidate {
  action: LegalAction;
  preview: Extract<CardPreview, { legal: true }>;
  cost: number;
  cardTableOrder: number;
  handIndex: number;
  targetOrder: number;
  offenseScore: number;
  effectiveAmount: number;
  preventedLoss: number;
  canPreventDeath: boolean;
}

const tie = (a: Candidate, b: Candidate) =>
  a.cost - b.cost || a.cardTableOrder - b.cardTableOrder || a.handIndex - b.handIndex || a.targetOrder - b.targetOrder;
const rescue = (a: Candidate, b: Candidate) =>
  b.preventedLoss - a.preventedLoss || b.effectiveAmount - a.effectiveAmount || tie(a, b);
const offense = (a: Candidate, b: Candidate) =>
  b.offenseScore - a.offenseScore || tie(a, b);
const efficiency = (a: Candidate, b: Candidate) =>
  (b.offenseScore / Math.max(1, b.cost)) - (a.offenseScore / Math.max(1, a.cost)) || offense(a, b);
const effective = (a: Candidate, b: Candidate) =>
  b.effectiveAmount - a.effectiveAmount || tie(a, b);

/**
 * 只读公开状态（猫血量与护盾、Boss 血量与燃烧、当前意图、手牌与能量）与领域查询；
 * 不读 seed、RNG、牌库与弃牌顺序。
 */
export function getCandidates(state: GameState, config: EngineConfig): Candidate[] {
  const intent = previewIntent(state, config);
  const locked = intent.targetCatId;
  return getLegalActions(state, config).flatMap(action => {
    const p = previewCard(state, action.cardId, action.targetCatId, config);
    if (!p.legal) return [];
    let effectiveAmount = 0, preventedLoss = 0, canPreventDeath = false;
    if (p.kind === 'shield' && locked !== null && p.targetCatId === locked && intent.turnType !== 'charge' && state.cats[locked].alive) {
      effectiveAmount = p.gained;
      const cat = state.cats[locked];
      const hpIfNoAction = cat.hp - Math.min(cat.hp, Math.max(0, intent.afterReduction - cat.shield));
      const hpAfterAction = cat.hp - Math.min(cat.hp, Math.max(0, intent.afterReduction - p.after));
      preventedLoss = hpAfterAction - hpIfNoAction;
      // 单张补完仍撑不住下一次连击线（<25% 最大生命）时，允许继续叠加第二张盾
      canPreventDeath = hpAfterAction < cat.hp * 0.25 + 6 && hpAfterAction > 0 && (hpIfNoAction <= 0 || hpAfterAction < 18) && p.gained >= 8;
    } else if (p.kind === 'heal') {
      effectiveAmount = p.actual;
      const id = p.targetCatId;
      if (locked !== null && id === locked && intent.turnType !== 'charge' && state.cats[id].alive) {
        const cat = state.cats[id];
        const hpIfNoAction = cat.hp - Math.min(cat.hp, Math.max(0, intent.afterReduction - cat.shield));
        const hpAfterAction = p.after - Math.min(p.after, Math.max(0, intent.afterReduction - cat.shield));
        preventedLoss = hpAfterAction - hpIfNoAction;
        canPreventDeath = hpIfNoAction <= 0 && hpAfterAction > 0;
      }
    }
    return [{
      action, preview: p, cost: p.cost,
      cardTableOrder: cardOrder.indexOf(p.cardType),
      handIndex: state.hand.indexOf(action.cardId),
      targetOrder: action.targetCatId ? catOrder.indexOf(action.targetCatId) : -1,
      offenseScore: p.kind === 'damage' ? p.expected.total + p.burnIncrement + (p.drawCount > 0 ? 2 : 0) : -Infinity,
      effectiveAmount, preventedLoss, canPreventDeath,
    }];
  });
}

const toPlay = (c: Candidate): Command => ({ type: 'PLAY_CARD', ...c.action });
const maxHpOf = (id: CatId, config: EngineConfig) => config.cats.find(c => c.id === id)?.maxHp ?? 1;

function chooseBalanced(state: GameState, config: EngineConfig, candidates: Candidate[], damage: Candidate[], heal: Candidate[], shield: Candidate[]): Candidate | undefined {
  const intent = previewIntent(state, config);
  const locked = intent.targetCatId;
  const activeTurn = intent.turnType !== 'charge' && locked !== null;

  // 1. 斩杀：本回合能直接把 Boss 打死，不浪费能量做防护。
  const burst = damage.reduce((s, c) => s + Math.min(c.preview.kind === 'damage' ? c.preview.expected.total : 0, 999), 0);
  if (damage.length && burst + state.boss.burningTicks * config.burn.bossDamagePerTick >= state.boss.hp && state.energy >= 3) {
    return damage.sort(offense)[0];
  }

  // 2. 救命：本回合被锁猫会被打倒且救得回来，优先用有效盾/奶止损（1 费优先）。
  const saving = candidates.filter(c => c.canPreventDeath && c.cost <= 1).sort(rescue);
  if (saving.length) return saving[0];

  // 3. 残血抬血：有猫血量不足最大生命 40%，在非重击回合优先用一张有效奶抬回安全线。
  if (intent.turnType !== 'heavy') {
    const lowHeal = heal.filter(c => c.preview.kind === 'heal' && state.cats[c.preview.targetCatId!].hp / maxHpOf(c.preview.targetCatId!, config) < 0.25)
      .sort(effective);
    if (lowHeal.length) return lowHeal[0];
  }

  // 4. 重击回合保护：被锁猫被打后会跌破 40% 生命时，先铺一层有效盾减伤。
  if (activeTurn && intent.turnType === 'heavy') {
    const id = locked!;
    const cat = state.cats[id];
    if (cat.hp - intent.predictedHpLoss < maxHpOf(id, config) * 0.25) {
      const s1 = shield.filter(c => c.preview.kind === 'shield' && c.preview.targetCatId === id && c.preventedLoss >= 8 && c.cost === 1).sort(effective);
      if (s1.length) return s1[0];
    }
  }

  // 5. 主输出：在当前能量内挑选“本回合期望总伤害最高”的伤害牌组合（先挂燃烧再引爆，避免只按单卡费效比贪便宜而剩能量打不出大招）。
  if (damage.length) {
    const best = pickBestDamagePlay(state, damage, config);
    if (best) return best;
  }

  // 6. 本回合无伤害牌可出：只在普攻回合给被锁目标补 1 张有效盾，其余能量可留着（不空奶、不乱叠盾）。
  if (activeTurn && intent.turnType === 'normal' && state.energy >= 1 && locked) {
    const sLock = shield.filter(c => c.preview.kind === 'shield' && c.preview.targetCatId === locked && c.preview.gained >= 8 && c.cost <= state.energy);
    if (sLock.length) return sLock.sort(effective)[0];
  }
  return undefined;
}

/** 枚举当前能量可负担的伤害牌组合，评估“先挂燃烧、再重牌”的顺序下的本回合总期望伤害，返回该组合最优的第一步。 */
function pickBestDamagePlay(state: GameState, damage: Candidate[], config: EngineConfig): Candidate | undefined {
  // 同牌种不同实例数值相同，按牌种归组后展开为各自实例的单元（保留实例 ID 以便副本推演合法移除）。
  const groups: { type: string; items: Candidate[] }[] = [];
  for (const c of damage) {
    const g = groups.find(x => x.type === c.preview.cardType);
    if (g) g.items.push(c);
    else groups.push({ type: c.preview.cardType, items: [c] });
  }
  interface Unit { rep: Candidate; inst: Candidate; cost: number }
  const units: Unit[] = [];
  for (const g of groups) for (const inst of g.items) units.push({ rep: g.items[0]!, inst, cost: inst.cost });

  // 生成所有可支付组合（上限 2^7=128 个非空子集，剪枝超能量分支）
  const combos: Unit[][] = [];
  const visit = (idx: number, acc: Unit[], costLeft: number) => {
    if (acc.length) combos.push(acc);
    for (let i = idx; i < units.length; i++) {
      const u = units[i]!;
      if (u.cost <= costLeft) visit(i + 1, [...acc, u], costLeft - u.cost);
    }
  };
  visit(0, [], state.energy);

  const evalSeq = (seq: Unit[]): number => {
    // 用轻量副本调用领域预览逐张推演：黑猫半血、连击递增、喵神燃烧条件加伤与元素倍率全部走统一规则，不写死牌表下标。
    // 只显式拷贝伤害预览用到的公开字段（不展开 state，避免触及 seed/deck/discard/rng 等隐藏信息）。
    const sim = {
      phase: state.phase, result: state.result, comboCount: state.comboCount,
      boss: { hp: state.boss.hp, maxHp: state.boss.maxHp, burningTicks: state.boss.burningTicks },
      cats: state.cats, hand: [...state.hand], energy: state.energy,
    } as unknown as GameState;
    let total = 0;
    for (const u of seq) {
      // 先用当前剩余能量预览（previewCard 内部会校验费用），合法打出后再扣能量。
      const pv = previewCard(sim, u.inst.action.cardId, undefined, config);
      if (!pv.legal || pv.kind !== 'damage') continue;
      sim.energy -= u.inst.cost;
      const hit = Math.min(sim.boss.hp, Math.max(0, pv.expected.total));
      sim.boss.hp -= hit;
      sim.comboCount += 1;
      total += hit;
      if (pv.burnWillApply && sim.boss.hp > 0) sim.boss.burningTicks = config.burn.ticksPerApplication;
      // 打出后从副本手牌移除该实例，确保后续预览不会把同一张牌重复计入。
      sim.hand = sim.hand.filter(id => id !== u.inst.action.cardId);
    }
    if (sim.boss.burningTicks > 0 && sim.boss.hp > 0) total += Math.min(sim.boss.hp, config.burn.bossDamagePerTick);
    return total;
  };

  const ordersOf = (unitsIn: Unit[]): Unit[][] => {
    // 只尝试少量有意义顺序：A) 未燃烧时火焰爪最先、喵神紧随；B) 高伤优先；C) 费低垫刀吃连击后放大牌
    const a = [...unitsIn].sort((x, y) => {
      const ra = x.rep.preview.cardType === 'fire_claw' && state.boss.burningTicks === 0 ? 0 : x.rep.preview.cardType === 'miao_descend' ? 1 : 2;
      const rb = y.rep.preview.cardType === 'fire_claw' && state.boss.burningTicks === 0 ? 0 : y.rep.preview.cardType === 'miao_descend' ? 1 : 2;
      return ra - rb || y.rep.preview.cost - x.rep.preview.cost || x.rep.cost - y.rep.cost;
    });
    const b = [...unitsIn].sort((x, y) => x.rep.cost - y.rep.cost || y.rep.offenseScore - x.rep.offenseScore);
    const c = [...unitsIn].sort((x, y) => y.rep.offenseScore - x.rep.offenseScore || x.rep.cost - y.rep.cost);
    return [a, b, c];
  };

  let bestFirst: Candidate | undefined;
  let bestVal = -1;
  for (const uList of combos) {
    for (const ord of ordersOf(uList)) {
      const v = evalSeq(ord);
      if (v > bestVal + 1e-6) { bestVal = v; bestFirst = ord[0]!.rep; }
    }
  }
  return bestFirst;
}

export function chooseAction(state: GameState, strategyId: StrategyId, config: EngineConfig): Command {
  const candidates = getCandidates(state, config);
  const intent = previewIntent(state, config);
  const heal = candidates.filter(c => c.preview.kind === 'heal' && c.effectiveAmount > 0);
  const shield = candidates.filter(c => c.preview.kind === 'shield' && c.effectiveAmount > 0);
  const damage = candidates.filter(c => c.preview.kind === 'damage');

  if (strategyId === 'balanced') {
    const chosen = chooseBalanced(state, config, candidates, damage, heal, shield);
    return chosen ? toPlay(chosen) : { type: 'END_TURN' };
  }
  if (strategyId === 'aggressive') {
    // 速攻对照：完全不交盾与奶，测试“零防守纯输出”能否成为单一必胜解。
    const chosen = damage.sort(efficiency)[0] ?? damage.sort(offense)[0];
    return chosen ? toPlay(chosen) : { type: 'END_TURN' };
  }
  // 生存：先稳血线与护盾，再输出。
  const saving = candidates.filter(c => c.canPreventDeath).sort(rescue);
  if (saving.length) return toPlay(saving[0]!);
  const hurt = heal.filter(c => state.cats[c.preview.targetCatId!].hp / maxHpOf(c.preview.targetCatId!, config) < 0.65).sort(effective);
  if (hurt.length) return toPlay(hurt[0]!);
  const locked = intent.targetCatId;
  if (shield.length) {
    const lockedSh = locked ? shield.filter(c => c.preview.kind === 'shield' && c.preview.targetCatId === locked && intent.turnType !== 'charge').sort(effective) : [];
    const anySh = lockedSh[0] ?? shield.sort(effective)[0];
    if (anySh && state.energy >= 2) return toPlay(anySh);
  }
  const d = damage.sort(efficiency)[0] ?? heal.sort(effective)[0] ?? shield.sort(effective)[0];
  return d ? toPlay(d) : { type: 'END_TURN' };
}
