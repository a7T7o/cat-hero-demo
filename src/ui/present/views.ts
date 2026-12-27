// 表现层只读派生：不修改 state、不消耗 RNG、不重算规则数值。
// 所有数字来自 domain 的 previewCard / previewIntent / GameState / GameEvent。
import { calculateDamage, energyForTurn, getCardDef, getLegalActions, previewCard, previewIntent, TURN_LIMIT } from '../../domain';
import { damageInput } from '../../domain/queries';
import type { CardDef, CardPreview, CatId, DamagePreview, Element, EngineConfig, GameEvent, GameState,
  IntentPreview, ResultKind } from '../../domain';
import { WORLD } from '../../data/presentation/world';
import { COPY } from '../../data/presentation/copy';
import { routeTagsOf, type RouteTag } from './routeTag';

/** 前庭牌面与详情共用开局展示条件；只创建只读派生，不重开真实对局或消耗随机数。 */
export function openingPreviewState(state: GameState, config: EngineConfig): GameState {
  const cats = { ...state.cats };
  for (const def of config.cats) cats[def.id] = { ...cats[def.id], hp:def.maxHp, shield:0, alive:true, burning:false };
  return { ...state, comboCount:0, boss:{...state.boss, hp:config.boss.maxHp, maxHp:config.boss.maxHp, burningTicks:0, charged:false}, cats };
}

export interface CardFaceValue { main: string; hint: string; foot: string; detail: string; value: number; min: number; max: number }
/** 不检查费用或手牌归属，不改资源、不取随机数；与结算共用伤害输入和计算函数。 */
export function cardFaceValue(state: GameState, def: CardDef, config: EngineConfig): CardFaceValue {
  if (def.category === 'damage') {
    const value = calculateDamage(damageInput(state, def, 100), config).total;
    const min = calculateDamage(damageInput(state, def, config.random.damagePercent.min), config).total;
    const max = calculateDamage(damageInput(state, def, config.random.damagePercent.max), config).total;
    const f = elemFactorOf(def.element, config);
    const boosted = f.num !== f.den;
    const range = min === max ? `${min}` : `${min}–${max}`;
    const mult = elemFactorName(def.element, f);
    const foot = boosted ? `克制 ${multText(f)}×` : def.id === 'wind_blade' ? '抽 1 张' : '单体';
    return {
      main: `攻击 ${value}`,
      hint: min === max ? range : `范围 ${range}`,
      foot,
      detail: `${range}${f.num !== f.den ? ` · ${mult}` : ' · 物理'}`,
      value, min, max,
    };
  }
  const value = def.category === 'shield' ? def.shieldBase : def.healBase + (state.cats.white.alive ? def.whiteBonus : 0);
  if (def.category === 'shield') {
    const clean = def.id === 'water_veil';
    return { main: `护盾 ${value}`, hint: `上限 ${config.shield.perCatCap}`, foot: clean ? '清燃烧' : '任意活猫',
      detail: `单猫护盾上限 ${config.shield.perCatCap}${clean ? '，清除燃烧' : ''}`, value, min: value, max: value };
  }
  return { main: `血量 +${value}`, hint: '治疗', foot: '任意活猫', detail: `恢复生命，不超过生命上限${state.cats.white.alive ? '（含白猫加成）' : ''}`, value, min: value, max: value };
}

export interface IntentView {
  type: 'normal' | 'charge' | 'heavy';
  title: string;
  number: number | null;
  targetCatId: CatId | null;
  targetName: string | null;
  text: string;
  exp: number;
  wouldDie: boolean;
}

export interface CatView {
  id: CatId;
  hp: number;
  maxHp: number;
  shield: number;
  alive: boolean;
  aimed: boolean;
  aimedType: 'normal' | 'heavy' | null;
  low: boolean;
}

export interface HandCardView {
  cardId: string;
  typeId: string;
  name: string;
  cost: number;
  element: string;
  category: 'damage' | 'shield' | 'heal';
  playable: boolean;
  selected: boolean;
  hintAnswer: boolean;
  shortText: string;
}

export interface BattleViews {
  turn: number;
  turnLimit: number;
  result: ResultKind | null;
  energy: number;
  energyMax: number;
  comboCount: number;
  comboBonus: number;
  boss: { hp: number; maxHp: number; burningTicks: number; burnPerTick: number; charged: boolean; half: boolean };
  intent: IntentView;
  cats: Record<CatId, CatView>;
  hand: HandCardView[];
  deckCount: number;
  discardCount: number;
  drawCount: number;
  comboHintShow: boolean;
  overflowWarning: boolean;
  routeTags: RouteTag[];
}

function elemFactorOf(attacker: Element, config: EngineConfig): { num: number; den: number } {
  if (attacker === 'physical' || attacker === 'natural') return { num: 1, den: 1 };
  const row = config.elements.multipliersForBossWind.find(r => r.attacker === attacker && r.defender === config.elements.bossElement);
  return row ? { num: row.numerator, den: row.denominator } : { num: 1, den: 1 };
}

/** 与 domain/damage.ts 相同：先按半进位取整（四舍五入），不做随机。 */
function roundBase(base: number, f: { num: number; den: number }): number {
  const n = base * f.num;
  const q = Math.floor(n / f.den);
  const r = n % f.den;
  return q + (2 * r >= f.den ? 1 : 0);
}

function elemFactorName(el: Element, f: { num: number; den: number }): string {
  const label = el === 'fire' ? '火→风' : el === 'water' ? '水→风' : '风→风';
  return `${label} ${multText(f)}×`;
}

function multText(f: { num: number; den: number }): string {
  const v = f.num / f.den;
  return Number.isInteger(v) ? v.toFixed(1) : String(+v.toFixed(2));
}

function formulaShort(def: CardDef, config: EngineConfig): string {
  const f = elemFactorOf(def.element, config);
  if (def.element === 'physical') return `物理 ×${multText(f)}`;
  if (f.num === f.den) return `同属 ×${multText(f)}`;
  const el = def.element === 'fire' ? '火' : def.element === 'water' ? '水' : '风';
  return f.num > f.den ? `${el}克风 ×${multText(f)}` : `${el}逆风 ×${multText(f)}`;
}

/** 牌面短效果：数值、倍率、上限、白猫加成全部从 config 派生（调参后卡面与预览/引擎保持一致）。 */
export function cardShortText(typeId: string, config: EngineConfig): string {
  const def = config.cards.find(c => c.id === typeId);
  if (!def) return '';
  if (def.category === 'shield') {
    if (def.id === 'water_veil') return `护盾 +${def.shieldBase} · 清除燃烧`;
    return `给一只猫 +${def.shieldBase} 壳（上限 ${config.shield.perCatCap}）`;
  }
  if (def.category === 'heal') {
    const healBase = 'healBase' in def ? def.healBase : 0;
    const whiteBonus = 'whiteBonus' in def ? def.whiteBonus : config.passives.white.bonus;
    return `回 ${healBase} 命；白猫亮着回 ${healBase + whiteBonus}`;
  }
  const f = elemFactorOf(def.element, config);
  let out = `${formulaShort(def, config)} = ${roundBase(def.damageBase, f)} 点`;
  const cond = 'conditionalBaseBonus' in def ? def.conditionalBaseBonus : 0;
  if (cond > 0) out += `；有火 ${roundBase(def.damageBase + cond, f)}`;
  return out;
}

/** 牌面右侧的醒目数字（配置派生：伤害取整、护盾量、治疗量）。 */
export function cardKeyNum(typeId: string, bossBurning: boolean, config: EngineConfig): string {
  const def = config.cards.find(c => c.id === typeId);
  if (!def) return '';
  if (def.category === 'shield') return `盾${def.shieldBase}`;
  if (def.category === 'heal') return `+${'healBase' in def ? def.healBase : 0}`;
  const f = elemFactorOf(def.element, config);
  const cond = 'conditionalBaseBonus' in def ? def.conditionalBaseBonus : 0;
  return String(roundBase(def.damageBase + (bossBurning ? cond : 0), f));
}

/** 牌面的目标与核心附加效果（与当前规则一致；手机端常驻可见，不依赖 hover）。 */
export function cardTargetText(typeId: string, config: EngineConfig): string {
  const def = config.cards.find(c => c.id === typeId);
  if (!def) return '';
  if (def.id === 'water_veil') return '目标：一只猫 · 清除燃烧';
  if (def.id === 'tail_guard') return '目标：一只猫 · 点猫可换';
  if (def.id === 'healing_purr') return '目标：伤势最重 · 点猫可换';
  if (def.id === 'fire_claw') return '目标：鼠王 · 点燃 2 跳';
  if (def.id === 'miao_descend') return '目标：鼠王 · 燃烧时加伤';
  if (def.id === 'wind_blade') return '目标：鼠王 · 摸 1 张';
  return '目标：鼠王';
}

/** 意图由 state.intent 直接映射，目标与 state.intent.targetCatId 一致；不判断、不换人。 */
export function intentView(state: GameState, preview: IntentPreview, config: EngineConfig): IntentView {
  const it = state.intent;
  const end = state.result !== null || state.phase === 'GAME_OVER';
  const targetCatId = it.turnType === 'charge' ? null : it.targetCatId;
  const targetName = targetCatId ? config.cats.find(c => c.id === targetCatId)!.name : null;
  if (end) {
    return { type: it.turnType, title: '本局已结束', number: null, targetCatId, targetName, text: '本局已结束', exp: 0, wouldDie: false };
  }
  if (it.turnType === 'charge') {
    return { type: 'charge', title: COPY.intent.chargeTitle, number: null, targetCatId: null, targetName: null,
      text: COPY.intent.chargeTarget, exp: 0, wouldDie: false };
  }
  if (it.turnType === 'heavy') {
    return { type: 'heavy', title: COPY.intent.heavyTitle, number: it.actualDamage,
      targetCatId, targetName, text: targetCatId ? COPY.intent.heavyTarget(targetCatId) : '这一响不出手',
      exp: preview.canAct ? preview.predictedHpLoss : 0, wouldDie: preview.canAct && preview.targetWouldDie };
  }
  return { type: 'normal', title: COPY.intent.normalTitle, number: it.actualDamage,
    targetCatId, targetName, text: targetCatId ? COPY.intent.normalTarget(targetCatId) : '这一响不出手',
    exp: preview.canAct ? preview.predictedHpLoss : 0, wouldDie: preview.canAct && preview.targetWouldDie };
}

export function buildBattleView(state: GameState, selected: string | null, config: EngineConfig): BattleViews {
  const preview = previewIntent(state, config);
  const intent = intentView(state, preview, config);
  const end = state.result !== null;
  const cats = Object.fromEntries((['orange', 'black', 'white'] as CatId[]).map(id => {
    const cat = state.cats[id];
    const def = config.cats.find(c => c.id === id)!;
    return [id, {
      id, hp: cat.hp, maxHp: def.maxHp, shield: cat.shield, alive: cat.alive,
      aimed: !end && intent.targetCatId === id,
      aimedType: intent.targetCatId === id ? intent.type : null,
      low: cat.alive && cat.hp <= Math.ceil(def.maxHp * 0.3),
    } as CatView];
  })) as Record<CatId, CatView>;

  // 可支付 = 在合法动作里存在该牌（护盾牌只要至少有一只存活猫可作目标即可）。不改合法动作。
  const playableIds = new Set(getLegalActions(state, config).map(a => a.cardId));
  // 可化解提示：只读。用 current previewIntent 与本回合剩余能量，检查“现在打出某张伤害/护盾牌是否能减少本响掉命”。
  const hintIds = answerHintIds(state, preview, config);

  const hand: HandCardView[] = state.hand.map(cardId => {
    const def = getCardDef(cardId, config)!;
    return {
      cardId, typeId: def.id, name: def.name, cost: def.cost, element: def.element,
      category: def.category, playable: playableIds.has(cardId), selected: selected === cardId,
      hintAnswer: hintIds.has(cardId) && selected !== cardId,
      shortText: cardShortText(def.id, config),
    };
  });

  // 连击提示：本响已出 2 张伤害牌，且手里还有可支付的伤害牌。只提示，不排序。
  const hasPlayableDamage = hand.some(c => c.playable && c.category === 'damage');
  const comboHintShow = state.phase === 'PLAYER_ACTION' && state.result === null
    && state.comboCount === config.combo.damageCardThreshold - 1 && hasPlayableDamage;

  return {
    turn: state.turn, turnLimit: TURN_LIMIT, result: state.result,
    energy: state.energy,
    // 取本回合开始时下发的能量上限（固定为配置中的每回合能量）。
    energyMax: (() => {
      const started = [...state.log].reverse().find(ev => ev.type === 'TURN_STARTED' && ev.turn === state.turn);
      return started?.type === 'TURN_STARTED' ? started.energy : energyForTurn(state, config);
    })(),
    comboCount: state.comboCount, comboBonus: config.combo.bonus,
    boss: {
      hp: state.boss.hp, maxHp: state.boss.maxHp, burningTicks: state.boss.burningTicks,
      burnPerTick: config.burn.bossDamagePerTick, charged: state.boss.charged,
      half: state.boss.hp > 0 && state.boss.hp * 2 < state.boss.maxHp,
    },
    intent, cats, hand,
    deckCount: state.deck.length, discardCount: state.discard.length, drawCount: state.deck.length,
    comboHintShow, overflowWarning: state.hand.length >= config.hand.maxSize,
    routeTags: routeTagsOf(state, config),
  };
}

export interface FeedLine { text: string; tone?: 'burn' | 'warn' | 'danger' }

/**
 * 常驻战斗回响：只从 state.log 的关键事件（伤害/护盾/治疗/燃烧/Boss 行动）派生，
 * 不改状态、不重算规则。按时间从旧到新；limit 取最近若干条。
 */
export function battleFeed(state: GameState, config: EngineConfig, limit = 2): FeedLine[] {
  const all: FeedLine[] = [];
  for (const ev of state.log) {
    switch (ev.type) {
      case 'TURN_STARTED':
        if (ev.turn > 1) all.push({ text: COPY.feedTurn(ev.turn, ev.energy) });
        break;
      case 'BOSS_DAMAGED': {
        const b = ev.breakdown;
        all.push({ text: COPY.feedBossHit(ev.cardName, b.total), tone: 'warn' });
        break;
      }
      case 'BURN_TICK':
        all.push({ text: COPY.feedBurn(ev.damage, ev.ticksAfter), tone: 'burn' });
        break;
      case 'SHIELD_GAINED':
        all.push({ text: COPY.feedShield(ev.targetCatId, ev.before, ev.after) });
        break;
      case 'HEALED':
        all.push({ text: COPY.feedHeal(ev.targetCatId, ev.before, ev.after) });
        break;
      case 'CAT_DAMAGED':
        all.push({ text: COPY.feedCatHit(ev.targetCatId, ev.hpLoss, ev.shieldAbsorbed), tone: ev.downed ? 'danger' : 'warn' });
        break;
      case 'BOSS_ACTED':
        // 受击结果已由 CAT_DAMAGED 记录；缩略战报不重复原始伤害。
        if (ev.turnType === 'charge') all.push({ text: COPY.feedBossCharge });
        break;
      case 'CAT_DOWNED': {
        
        all.push({ text: `${WORLD.shortCat[ev.targetCatId]}倒下，被动失效（能量仍为每回合 3 点）`, tone: 'danger' });
        break;
      }
      case 'BURN_CLEARED':
        all.push({ text: `${WORLD.shortCat[ev.targetCatId]}的燃烧已清除` });
        break;
      case 'CARD_OVERFLOWED':
        all.push({ text: COPY.feedOverflow(ev.cardName), tone: 'warn' });
        break;
      default: break;
    }
  }
  if (!(limit > 0)) return [];
  return all.slice(-Math.max(1, Math.floor(limit)));
}

/** 可化解提示：返回当前手牌里“能减少本响预计掉命”的牌 id 集合。纯只读推演；不改变合法动作。 */
export function answerHintIds(state: GameState, preview: IntentPreview, config: EngineConfig): Set<string> {
  const out = new Set<string>();
  if (state.result !== null || state.phase !== 'PLAYER_ACTION') return out;
  if (state.intent.turnType === 'charge' || !preview.canAct && !preview.burnWillDefeatBoss) return out;
  if (preview.burnWillDefeatBoss) return out;
  const base = preview.predictedHpLoss;
  if (base <= 0 && !preview.targetWouldDie) return out;
  const target = preview.targetCatId;
  for (const cardId of new Set(state.hand)) {
    const def = getCardDef(cardId, config);
    if (!def || def.cost > state.energy) continue;
    if (def.category === 'shield' && target) {
      const p = previewCard(state, cardId, target, config);
      if (p.legal && p.kind === 'shield' && p.gained > 0) out.add(cardId);
    } else if (def.category === 'heal') {
      const p = previewCard(state, cardId, undefined, config);
      if (p.legal && p.kind === 'heal' && p.actual > 0 && target && p.targetCatId === target) out.add(cardId);
    }
  }
  return out;
}

/** 结算短评：只据本局 stats 与 log，不编造未发生的事件。 */
export function resultQuote(state: GameState): string {
  const s = state.stats;
  const r = state.result;
  if (r === 'VICTORY') {
    const black = s.burnDamageDealt >= 15 || s.playedByName.fire_claw >= 3;
    if (black) return COPY.resultQuote.burn;
    // 连击触发次数：数 BOSS_DAMAGED 中 comboBonus>0 的次数
    const comboTriggers = state.log.filter(ev => ev.type === 'BOSS_DAMAGED' && ev.breakdown.comboBonus > 0).length;
    if (comboTriggers >= 2) return COPY.resultQuote.combo;
    const heavyShielded = state.log.filter(ev => ev.type === 'BOSS_ACTED' && ev.turnType === 'heavy' && ev.rawDamage > 0).length;
    if (heavyShielded >= 2 && s.damageTakenHp <= 30) return COPY.resultQuote.brace;
    if (state.cats.orange.alive && state.cats.black.alive && state.cats.white.alive && s.playedByName.healing_purr >= 2) return COPY.resultQuote.keepalive;
    if ((state.endedOnTurn ?? 99) <= 6) return COPY.resultQuote.fast;
    return COPY.resultQuote.win;
  }
  if (r === 'DEFEAT_WIPE') {
    if (state.boss.hp > 0 && state.boss.hp <= 30) return COPY.resultQuote.nearWin(state.boss.hp);
    const firstDown = state.log.find(ev => ev.type === 'CAT_DOWNED');
    if (firstDown && firstDown.type === 'CAT_DOWNED' && firstDown.targetCatId === 'white') return COPY.resultQuote.whiteFirst;
    if (state.endedOnTurn === 3) return COPY.resultQuote.heavyWipe;
    return COPY.resultQuote.wipe;
  }
  if (r === 'DEFEAT_TIMEOUT') {
    if (s.damageDealtToBoss < 130) return COPY.resultQuote.slow;
    if (s.damageDealtToBoss >= 200) return COPY.resultQuote.almost;
    return COPY.resultQuote.timeout;
  }
  return COPY.resultQuote.win;
}

export function topCardOf(state: GameState, config: EngineConfig): { name: string; count: number } {
  let bestId: string | null = null;
  let best = 0;
  for (const def of config.cards) {
    const n = state.stats.playedByName[def.id] ?? 0;
    if (n > best) { best = n; bestId = def.id; }
  }
  return { name: bestId ? config.cards.find(c => c.id === bestId)!.name : '—', count: best };
}

export function maxHitOf(state: GameState): { value: number; by: string } {
  let max = 0;
  let by = '';
  for (const ev of state.log) {
    if (ev.type === 'BOSS_DAMAGED' && ev.breakdown.total > max) { max = ev.breakdown.total; by = ev.cardName; }
    if (ev.type === 'BURN_TICK' && ev.damage > max) { max = ev.damage; by = '燃烧'; }
  }
  return { value: max, by };
}

/** 结算“本局最常用/最高单次/造成/承受/壳挡”全部只据 state.stats 与 log。 */
export function resultSummary(state: GameState, config: EngineConfig) {
  const top = topCardOf(state, config);
  const max = maxHitOf(state);
  return {
    result: state.result ?? 'DEFEAT_TIMEOUT',
    turn: state.endedOnTurn ?? state.turn,
    dealt: state.stats.damageDealtToBoss,
    taken: state.stats.damageTakenHp,
    absorbed: state.stats.shieldAbsorbed,
    topCard: top.name, topCount: top.count,
    maxHit: max.value, maxHitBy: max.by || '—',
    quote: resultQuote(state),
    routeTags: routeTagsOf(state, config),
    cats: {
      orange: { hp: state.cats.orange.hp, alive: state.cats.orange.alive },
      black: { hp: state.cats.black.hp, alive: state.cats.black.alive },
      white: { hp: state.cats.white.hp, alive: state.cats.white.alive },
    },
  };
}

/** 战报：按响分组，从 event.log 生成，不硬编码。 */
export function logGroups(state: GameState, config: EngineConfig): { title: string; lines: { text: string; tone?: string }[] }[] {
  // 每个 TURN_STARTED 开启一组；首响由 GAME_STARTED 后的 TURN_STARTED 1 开启。
  const groups: { turn: number; lines: { text: string; tone?: string }[] }[] = [];
  let cur: { turn: number; lines: { text: string; tone?: string }[] } | null = null;
  let curTurn = 1;
  const name = (id: CatId) => config.cats.find(c => c.id === id)!.name;
  const push = (turn: number, text: string, tone?: string) => {
    if (!cur || cur.turn !== turn) { cur = { turn, lines: [] }; groups.push(cur); }
    cur.lines.push({ text, tone });
  };
  for (const ev of state.log) {
    if (ev.type === 'TURN_STARTED') curTurn = ev.turn;
    switch (ev.type) {
      case 'CARD_PLAYED':
        push(curTurn, `打出「${ev.cardName}」（${ev.cost} 火籽，剩 ${ev.energyAfter}）`);
        break;
      case 'BOSS_DAMAGED': {
        const b = ev.breakdown;
        const parts = [`基础 ${b.base}`, `× ${b.elemNum}/${b.elemDen}`, `× ${ev.pct}%`];
        if (b.blackBonus) parts.push(`+ 黑猫 ${b.blackBonus}`);
        if (b.comboBonus) parts.push(`+ 连击 ${b.comboBonus}`);
        push(curTurn, `鼠王 −${b.total}（${parts.join(' ')}），剩 ${ev.hpAfter}`);
        break;
      }
      case 'BURN_APPLIED':
        push(curTurn, `${ev.refreshed ? '刷新' : '点燃'}燃烧：${ev.ticksAfter} 跳 × ${ev.damagePerTick}`);
        break;
      case 'SHIELD_GAINED':
        push(curTurn, `${name(ev.targetCatId)} 壳 ${ev.before} → ${ev.after}${ev.overflow ? `（溢出 ${ev.overflow}）` : ''}`);
        break;
      case 'BURN_CLEARED':
        push(curTurn, `${name(ev.targetCatId)}的燃烧已被水幕清除`);
        break;
      case 'CAT_DOWNED':
        push(curTurn, `${name(ev.targetCatId)}倒下，被动失效`, 'danger');
        break;
      case 'HEALED':
        push(curTurn, `${name(ev.targetCatId)} 命 ${ev.before} → ${ev.after}（实际 +${ev.actual}${ev.overflow ? `，溢出 ${ev.overflow}` : ''}）`);
        break;
      case 'CARD_DRAWN':
        push(curTurn, `抽到「${ev.cardName}」`);
        break;
      case 'CARD_OVERFLOWED':
        push(curTurn, `手牌满了，「${ev.cardName}」掉进弃牌堆`, 'warn');
        break;
      case 'DECK_RESHUFFLED':
        push(curTurn, `弃牌洗回牌库（${ev.deckCount} 张）`);
        break;
      case 'BURN_TICK':
        push(curTurn, `燃烧 −${ev.damage}：鼠王 ${ev.hpBefore} → ${ev.hpAfter}，剩 ${ev.ticksAfter} 跳`, 'burn');
        break;
      case 'CAT_DAMAGED':
        push(curTurn, `${name(ev.targetCatId)} 受击 ${ev.raw}：${ev.orangeReduction ? `围裙 −${ev.orangeReduction}，` : ''}${ev.shieldAbsorbed ? `壳挡 ${ev.shieldAbsorbed}，` : ''}掉命 ${ev.hpLoss}${ev.overkill ? `（过量 ${ev.overkill}）` : ''}${ev.downed ? ' · 灯灭' : ''}`, ev.downed ? 'danger' : 'warn');
        break;
      case 'BOSS_ACTED':
        push(curTurn, ev.turnType === 'charge' ? '鼠王上发条（下一响重击）' : `鼠王${ev.label} ${ev.rawDamage} → ${ev.targetCatId ? name(ev.targetCatId) : '—'}`, ev.turnType === 'heavy' ? 'danger' : undefined);
        break;
      case 'TURN_STARTED':
        push(ev.turn, `第 ${ev.turn} 响开始：火籽 ${ev.energy}`);
        break;
      case 'INTENT_REVEALED':
        if (ev.intent.turnType === 'charge') push(ev.turn, '意图：上发条（这一响不出手）');
        else push(ev.turn, `意图：${ev.intent.label} ${ev.intent.actualDamage}${ev.intent.targetCatId ? ' → ' + name(ev.intent.targetCatId) : ''}`);
        break;
      case 'GAME_ENDED':
        push(ev.endedOnTurn, ev.result === 'VICTORY' ? '发条断了！' : ev.result === 'DEFEAT_WIPE' ? '三灯皆灭……' : '第十响钟过了，发条上满', 'danger');
        break;
      default: break;
    }
  }
  return groups.map(g => ({ title: `第 ${g.turn} 响`, lines: g.lines })).reverse();
}
