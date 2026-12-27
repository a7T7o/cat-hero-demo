import { getCardDef, getLegalActions, previewCard, previewIntent, TURN_LIMIT } from '../../domain';
import type { CardPreview, CatId, EngineConfig, GameState, IntentPreview } from '../../domain';
import { COPY } from '../../data/presentation/copy';
import { WORLD, CAT_ORDER } from '../../data/presentation/world';
import { icon } from '../icons';
import { escapeHtml as e, pct, cx } from '../dom';
import { battleFeed, buildBattleView, cardFaceValue, cardTargetText } from '../present/views';
import { GUIDED_STEPS, lessonCopy } from '../lesson';
import type { AppModel } from '../types';

export function nextIntentHint(state: GameState, config: EngineConfig): string {
  if (state.result !== null) return COPY.intent.nextNone;
  if (state.turn >= TURN_LIMIT) return COPY.intent.nextFinal;
  const normal = config.boss.cycle.find(c => c.turnType === 'normal');
  const heavy = config.boss.cycle.find(c => c.turnType === 'heavy');
  if (state.intent.turnType === 'normal') return COPY.intent.nextNormal;
  if (state.intent.turnType === 'charge') return COPY.intent.nextCharge(heavy?.turnType === 'heavy' ? heavy.chargedDamage : 0);
  return COPY.intent.nextHeavy(normal?.turnType === 'normal' ? normal.damage : 0);
}
export function noPlayableCards(state: GameState, config: EngineConfig): boolean {
  return state.result === null && state.phase === 'PLAYER_ACTION' && getLegalActions(state, config).length === 0;
}

function bossStatus(state: GameState): string {
  return `<div class="boss-statusline" data-boss-status>
    <span class="boss-element" title="${e(COPY.elemRuleTitle)}">${icon('elem/wind')}风属性 <small class="boss-elem-hint">火→风 1.5×</small></span>
    ${state.boss.burningTicks > 0 ? `<span class="boss-burning">${icon('status/burn')}燃烧 · 剩 ${state.boss.burningTicks} 次</span>` : ''}
    ${state.boss.charged ? `<span class="boss-charged">${icon('intent/charge')}已蓄力</span>` : ''}
    ${state.boss.hp > 0 && state.boss.hp * 2 < state.boss.maxHp && state.cats.black.alive ? '<span class="boss-exposed">半血以下 · 黑猫 +3</span>' : ''}
  </div>`;
}
function header(state: GameState): string {
  return `<header class="battle-topbar" data-guide-target="topbar">
    <button type="button" class="battle-pause" data-action="open-exit" data-focus="exit" aria-label="暂停，返回或重开"><span aria-hidden="true">Ⅱ</span><span>暂停</span></button>
    <div class="battle-level"><strong>九命炉厅</strong><span class="battle-round" aria-label="第 ${state.turn} 回合，共 ${TURN_LIMIT} 回合">第 <b>${state.turn}</b> / ${TURN_LIMIT} 回合</span></div>
    <nav class="battle-tools" aria-label="游戏菜单">
      <button type="button" data-action="open-rules" data-focus="rules" aria-label="查看玩法详情">${icon('misc/info')}<span>详情</span></button>
      <button type="button" data-action="open-set" data-focus="set" aria-label="设置">${icon('fx/gear')}<span>设置</span></button>
    </nav>
  </header>`;
}
function bossHud(state: GameState, model: AppModel): string {
  const b = state.boss;
  return `<section class="boss-hud" data-guide-target="boss" aria-label="鼠王状态">
    <div class="boss-vitals">
      <div class="boss-meter" role="meter" aria-label="鼠王血量" aria-valuemin="0" aria-valuemax="${b.maxHp}" aria-valuenow="${b.hp}">
        ${model.bossGhost !== null && model.bossGhost > pct(b.hp, b.maxHp) ? `<i class="boss-meter-ghost" style="width:${model.bossGhost}%"></i>` : ''}
        <i class="boss-meter-fill" style="width:${pct(b.hp, b.maxHp)}%"></i><i class="boss-meter-half"></i>
      </div>
      <span class="boss-health-number">${b.hp}<small> / ${b.maxHp}</small></span>
      <strong class="boss-health-name">${e(WORLD.bossName)}</strong>
    </div>
    ${bossStatus(state)}
  </section>`;
}
function intentHtml(state: GameState, config: EngineConfig, pv: IntentPreview): string {
  const it = state.intent;
  const ended = state.result !== null;
  const target = pv.targetCatId ? WORLD.shortCat[pv.targetCatId] : null;
  const title = ended ? '本局已结束' : it.turnType === 'charge' ? '蓄力' : it.label;
  const subtitle = ended ? '' : it.turnType === 'charge' ? '这一回合不攻击' : `${target ?? '无目标'}${pv.canAct ? ` · 预计失去 ${pv.predictedHpLoss} 血量` : ' · 不会命中'}`;
  return `<button type="button" class="enemy-intent enemy-intent--${it.turnType}" id="intent" data-guide-target="intent" data-action="inspect" data-key="boss" data-focus="intent" aria-label="${e(title + ' ' + subtitle + '；下一回合：' + nextIntentHint(state, config))}">
    <span class="enemy-intent-icon">${icon(`intent/${it.turnType}`)}</span><span class="enemy-intent-copy"><strong>${e(title)}${!ended && it.turnType !== 'charge' ? ` <b>${it.actualDamage}</b>` : ''}</strong><span>${e(subtitle)}</span><small>${state.turn >= TURN_LIMIT ? '最后一回合' : '下回合：' + e(nextIntentHint(state, config))}</small></span>
  </button>`;
}
function bossHtml(state: GameState, model: AppModel): string {
  const dead = model.bossDead || state.result === 'VICTORY';
  return `<button type="button" class="${cx('boss', model.bossHit && 'is-hit', model.bossCharge && 'is-charging', model.bossHeavy && 'is-heavy', state.boss.burningTicks > 0 && !dead && 'is-burning', dead && 'is-dead')}" id="boss" data-action="inspect" data-key="boss" data-focus="boss" aria-label="查看${e(WORLD.bossName)}能力">
    <span class="boss-base" aria-hidden="true"></span><span class="boss-art">${icon('boss/rat')}</span>
    <span class="boss-eye" ${model.bossEye ? `style="--eye:${model.bossEye}"` : ''} aria-hidden="true"></span>
  </button>`;
}

function catHtml(state: GameState, model: AppModel, id: CatId, intent: IntentPreview): string {
  const def = model.config.cats.find(c => c.id === id)!;
  const cat = state.cats[id];
  const selected = model.selected ? getCardDef(model.selected, model.config) : null;
  const support = selected?.category === 'shield' || selected?.category === 'heal';
  const aimed = !model.animating && intent.canAct && intent.targetCatId === id;
  const loss = aimed ? intent.predictedHpLoss : 0;
  const after = Math.max(0, cat.hp - loss);
  const cls = cx('cat', `cat--${id}`, !cat.alive && 'is-down', aimed && 'is-aimed', aimed && state.intent.turnType === 'heavy' && 'is-aimed-heavy', support && cat.alive && 'is-targetable', support && model.targetCat === id && 'is-picked', model.catHit === id && 'is-hit');
  const passive: Record<CatId, string> = { orange: '首伤 −2', black: '半血 +3', white: '奶量 +2' };
  const hpAria = `${cat.hp}/${def.maxHp}${loss > 0 ? `，受击后预计 ${after}，实际尚未扣除` : ''}`;
  return `<button type="button" class="${cls}" data-action="cat" data-cat="${id}" data-focus="cat-${id}" aria-label="${e(def.name)}，生命 ${e(hpAria)}，护盾 ${cat.shield}，${e(WORLD.catPassiveShort[id])}${support ? '，点击更换支援目标' : '，点击查看能力'}" aria-pressed="${support && model.targetCat === id}">
    <span class="cat-foot" aria-hidden="true"></span><span class="cat-art">${icon(`cat/${id}`)}</span>
    ${model.catFlash[id] ? `<span class="impact-label">${e(model.catFlash[id]!)}</span>` : ''}
    <span class="cat-plate">
      <span class="cat-name">${e(WORLD.shortCat[id])}<small class="cat-class-label">${e(WORLD.catClass[id])}</small>${cat.shield > 0 ? `<span class="cat-armor">${icon('status/shield')}${cat.shield}</span>` : ''}${cat.burning ? icon('status/burn') : ''}</span>
      <span class="cat-passive">${cat.alive ? e(passive[id]) : '已倒下'}</span>
      <span class="cat-health${loss > 0 ? ' has-forecast' : ''}" data-hp="${cat.hp}" data-after="${after}" data-loss="${loss}">
        <span class="cat-hpbar"><i class="cat-hp-fill" style="width:${pct(cat.hp, def.maxHp)}%"></i>${loss > 0 ? `<i class="cat-hp-loss" style="left:${pct(after, def.maxHp)}%;width:${pct(loss, def.maxHp)}%"></i>` : ''}</span>
        <span class="cat-hptxt" aria-hidden="true"><span class="hp-numbers"><b class="hp-now">${cat.hp}</b>${loss > 0 ? `<b class="hp-after">${after}</b>` : ''}</span><small>/ ${def.maxHp}</small></span>
      </span>
    </span>
  </button>`;
}
function aimLayer(state: GameState, intent: IntentPreview): string {
  if (!intent.canAct || !intent.targetCatId || state.intent.turnType === 'charge') return '<div class="aimlayer" aria-hidden="true"></div>';
  return `<div class="aimlayer" data-aim="1" data-heavy="${state.intent.turnType === 'heavy' ? 1 : 0}" data-aim-target="${intent.targetCatId}" aria-hidden="true"><svg focusable="false"></svg></div>`;
}
function segmentHitsRect(x1: number, y1: number, x2: number, y2: number, r: { l: number; t: number; rr: number; b: number }): boolean {
  // Liang–Barsky 线段裁剪：判断连线是否穿过意图卡矩形（外扩留边后）。
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const clip = (p: number, q: number) => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    return true;
  };
  return clip(-dx, x1 - r.l) && clip(dx, r.rr - x1) && clip(-dy, y1 - r.t) && clip(dy, r.b - y1) && t0 <= t1;
}
/** 连线的终点直接读脚底光环的位置，绝不瞄准脸、名字或血条；若直线路径穿过意图卡，则从意图卡下方绕行。 */
export function positionAimLines(root: ParentNode): void {
  for (const layer of root.querySelectorAll<HTMLElement>('.aimlayer[data-aim="1"]')) {
    const screen = layer.closest('.battle-screen');
    const boss = screen?.querySelector<HTMLElement>('.boss-art');
    const foot = screen?.querySelector<HTMLElement>(`.cat[data-cat="${layer.dataset.aimTarget}"] .cat-foot`);
    const intentEl = screen?.querySelector<HTMLElement>('.enemy-intent');
    const svg = layer.querySelector('svg');
    if (!boss || !foot || !svg) continue;
    const lr = layer.getBoundingClientRect(), br = boss.getBoundingClientRect(), fr = foot.getBoundingClientRect();
    if (lr.width < 2 || lr.height < 2) continue;
    const fx = br.left + br.width * .12 - lr.left, fy = br.top + br.height * .78 - lr.top;
    const tx = fr.left + fr.width / 2 - lr.left, ty = fr.top + fr.height * .5 - lr.top;
    const heavy = layer.dataset.heavy === '1';
    const color = heavy ? '#ff7b66' : '#ffc266';
    let d = `M${fx.toFixed(1)} ${fy.toFixed(1)} Q${((fx + tx) / 2).toFixed(1)} ${(Math.min(fy, ty) - 14).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    if (intentEl) {
      const ir = intentEl.getBoundingClientRect();
      const box = { l: ir.left - lr.left - 8, t: ir.top - lr.top - 8, rr: ir.right - lr.left + 8, b: ir.bottom - lr.top + 8 };
      if (segmentHitsRect(fx, fy, tx, ty, box)) {
        const arcY = Math.max(20, box.t - 12);
        const leftX = box.l - 12;
        d = `M${fx.toFixed(1)} ${fy.toFixed(1)} C${fx.toFixed(1)} ${arcY.toFixed(1)} ${(box.rr + 14).toFixed(1)} ${arcY.toFixed(1)} ${leftX.toFixed(1)} ${(box.t + 6).toFixed(1)} C${(leftX - 8).toFixed(1)} ${(ty - 28).toFixed(1)} ${(tx + 14).toFixed(1)} ${(ty - 10).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
      }
    }
    svg.setAttribute('viewBox', `0 0 ${lr.width} ${lr.height}`);
    svg.innerHTML = `<defs><marker id="aimhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="18" markerHeight="18" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${color}" stroke="#102f33" stroke-width="1"/></marker></defs><path class="aimline${heavy ? ' is-heavy' : ''}" d="${d}" marker-end="url(#aimhead)"/>`;
    layer.dataset.aimTo = `${tx.toFixed(1)},${ty.toFixed(1)}`;
  }
}
function handCard(state: GameState, model: AppModel, id: string, i: number): string {
  const def = getCardDef(id, model.config)!;
  const elem = ({ physical: '物理', fire: '火', wind: '风', water: '水', natural: '自然' })[def.element];
  const selected = model.selected === id;
  const face = cardFaceValue(state, def, model.config);
  const target = cardTargetText(def.id, model.config);
  const center = (state.hand.length - 1) / 2;
  const distance = Math.abs(i - center) / Math.max(1, center);
  const rot = Math.sign(i - center) * Math.min(5, distance * 5);
  const lift = Math.round((1 - distance) * 6);
  return `<button type="button" class="hand-card card--${def.element}${selected ? ' is-selected' : ''}${def.cost > state.energy ? ' is-unaffordable' : ''}" data-action="card" data-card="${id}" data-index="${i}" data-cost="${def.cost}" data-focus="card-${id}" aria-pressed="${selected}" aria-label="${e(def.name)}，费用 ${def.cost}，${e(elem)}，${e(face.main)}，${e(face.detail)}，${e(target)}${def.cost > state.energy ? '，能量不足，仍可查看' : ''}" style="--rot:${rot.toFixed(1)}deg;--fan-lift:${lift}px;--order:${i}" ${state.result ? 'disabled' : ''}>
    <span class="card-cost">${def.cost}</span><span class="card-type">${icon(`elem/${def.element}`)}<span>${elem}</span></span>
    <span class="card-ill">${icon(`card/${def.id}`)}</span>
    <strong class="card-name">${e(def.name)}</strong><strong class="card-main">${e(face.main)}</strong><span class="card-text">${e(face.hint)}</span><span class="card-target">${e(face.foot)}</span>
  </button>`;
}
function logHtml(state: GameState, config: EngineConfig): string {
  const lines = battleFeed(state, config, Number.MAX_SAFE_INTEGER);
  return `<section class="battle-log" data-action="open-log" data-focus="log" tabindex="0" role="button" aria-label="战报，向上滚动回看，点击查看全部历史">
    <h2>战报 <small>第 ${state.turn} 回合</small></h2><div class="log-scroll" tabindex="-1">${lines.length ? lines.map(l => `<p class="feed-line${l.tone ? ` is-${l.tone}` : ''}">${e(l.text)}</p>`).join('') : '<p class="feed-empty">战斗开始</p>'}</div>
  </section>`;
}
function dockHtml(state: GameState, model: AppModel, preview: CardPreview | null, guide: string): string {
  const view = buildBattleView(state, model.selected, model.config);
  const selected = model.selected ? getCardDef(model.selected, model.config) : null;
  const valid = !!preview?.legal && !model.animating && !state.result;
  let selection = '';
  if (selected) {
    const face = cardFaceValue(state, selected, model.config);
    const extra = preview?.legal ? preview.kind === 'damage' ? `约 ${preview.expected.total} 伤害` : preview.kind === 'heal' ? `${WORLD.shortCat[preview.targetCatId]} 实际 +${preview.actual} 血量` : `${WORLD.shortCat[preview.targetCatId]} 实际 +${preview.gained} 护盾` : selected.cost > state.energy ? `${face.main} · 能量不足` : selected.category === 'shield' || selected.category === 'heal' ? `${face.main} · 请选择有效目标` : face.detail;
    selection = `<div class="hand-selection" data-guide-target="selection"><span class="selection-result">${e(extra)}</span><button type="button" class="play-card" data-action="play" data-focus="play" ${!valid ? 'disabled' : ''}>打出</button><button type="button" class="cancel-card" data-action="cancel" data-focus="cancel" aria-label="放下选中的牌">×</button></div>`;
  }
  const phase = model.animating ? model.busyLabel : model.confirmEnd ? '还有可出的牌' : noPlayableCards(state, model.config)
    ? (selected ? '看完可放下或结束' : model.lesson.active || model.lesson.guidedStep !== null || model.overlay ? '没有可出的牌' : '即将结束回合')
    : state.energy <= 0 && !state.result ? '能量已用完，可结束回合' : '';
  const seeds = Array.from({ length: model.config.energy.perTurn }, (_, i) => {
    const kind = i < state.energy ? 'lit' : i < view.energyMax ? 'spent' : 'missing';
    return `<span class="fireball is-${kind}" style="--seed-index:${i}">${icon('fx/ember')}</span>`;
  }).join('');
  return `<footer class="battle-dock${guide ? ' has-guide' : ''}">
    ${guide ? `<div class="guide-slot" data-guide-slot>${guide}</div>` : ''}
    <div class="resource-control" data-guide-target="resource" role="img" aria-label="能量 ${state.energy}/${view.energyMax}，每回合固定重置为 ${view.energyMax} 点（火籽）">
      <span class="fire-seeds" aria-hidden="true">${seeds}</span>
      <span class="resource-caption">能量 <small>${state.energy}/${view.energyMax}</small></span>
    </div>
    <section class="hand-panel${selected ? ' has-selection' : ''}" data-guide-target="hand" aria-label="手牌，保留发牌顺序，可左右滑动">
      <div class="hand-meta"><div class="piles"><button type="button" class="pile" data-action="open-pile" data-focus="pile-deck">牌库 <b>${view.deckCount}</b></button><button type="button" class="pile" data-action="open-pile" data-focus="pile-discard">弃牌 <b>${view.discardCount}</b></button></div>${selection || `<span class="hand-count">${view.comboHintShow ? `连击 ${state.comboCount} / ${model.config.combo.damageCardThreshold} · 下张 +${view.comboBonus}` : `手牌 ${state.hand.length} / ${model.config.hand.maxSize}${view.overflowWarning ? ' · 已满' : ''}`}</span>`}</div>
      <div class="hand-scroller" id="handrow"><div class="hand-fan">${state.hand.map((id, i) => handCard(state, model, id, i)).join('') || '<span class="hand-empty">手牌已空</span>'}</div></div>
    </section>
    <div class="turn-control" data-guide-target="turn"><button type="button" class="end-turn${model.confirmEnd ? ' is-confirming' : ''}" data-action="end" data-focus="main" ${model.animating || state.result !== null ? 'disabled' : ''}>${model.confirmEnd ? '确认结束' : '结束'}<span>当前回合</span></button><span class="turn-status" role="status">${e(phase)}</span></div>
  </footer>`;
}
function pointerHtml(): string {
  return `<div class="guide-visuals" aria-hidden="true"><div class="guide-focus" id="guide-focus" hidden><i class="guide-caret"></i></div></div>`;
}
function lessonHtml(model: AppModel): string {
  if (model.overlay || model.animating) return '';
  const guidedStep = model.lesson?.guidedStep ?? null;
  const step = guidedStep === null ? undefined : GUIDED_STEPS[guidedStep];
  if (step && guidedStep !== null) {
    const body = 'touchBody' in step && model.touchInput ? step.touchBody : step.body;
    return `<aside class="battle-lesson" id="walkthrough" data-guide-step="${guidedStep}" data-guide-anchor="${step.target}" role="note" aria-live="polite" aria-labelledby="guide-title"><strong id="guide-title">${e(step.title)}</strong><p>${e(body)}</p><div class="guide-actions"><button type="button" data-action="guide-skip" data-focus="guide-skip">跳过指引</button><button type="button" data-action="guide-next" data-focus="guide-next">${guidedStep >= GUIDED_STEPS.length - 1 ? '知道了' : '下一步'}</button></div></aside>`;
  }
  const key = model.lesson?.active;
  if (!key) return '';
  const text = lessonCopy(key, !!model.touchInput, model.config);
  return `<aside class="battle-lesson" id="lesson" data-lesson="${key}" data-anchor="${e(text.anchor)}" role="note" aria-live="polite" aria-labelledby="lesson-title"><strong id="lesson-title">${e(text.title)}</strong><p>${e(text.body)}</p><div class="guide-actions"><button type="button" data-action="lesson-skip" data-focus="lesson-skip">不再提示</button><button type="button" data-action="lesson-dismiss" data-focus="lesson-dismiss">知道了</button></div></aside>`;
}
/** 用同一个 DOM 同时承载横屏/竖屏；尺寸连续变化，只在方向改变时重排。 */
export function renderBattle(model: AppModel): string {
  const state = model.display, config = model.config;
  const intent = previewIntent(state, config);
  const preview = model.selected ? previewCard(state, model.selected, model.targetCat ?? undefined, config) : null;
  const float = model.float;
  const guide=lessonHtml(model);
  return `<div class="screen hall battle-screen${model.shaking ? ' is-shake' : ''}${guide ? ' has-guide' : ''}" data-scene="battle" data-turn="${state.turn}" data-energy="${state.energy}" data-boss-hp="${state.boss.hp}" data-burning="${state.boss.burningTicks}" data-result="${state.result ?? ''}" data-animating="${model.animating ? 1 : 0}" data-selected="${model.selected ?? ''}" data-target="${model.targetCat ?? ''}" data-overlay="${model.overlay ?? ''}" data-tut="${model.lesson?.active || model.lesson?.guidedStep != null ? 1 : 0}">
    ${header(state)}
    <main class="arena battle-arena" id="arena" aria-label="三猫与机械鼠王的战场">
      <div class="arena-bg" aria-hidden="true">${icon('scene/hall', 'scene-art')}</div><div class="arena-vignette" aria-hidden="true"></div>
      ${bossHud(state, model)}${bossHtml(state, model)}${intentHtml(state, config, intent)}${logHtml(state, config)}
      ${aimLayer(state, intent)}<div class="cats" data-guide-target="cats">${CAT_ORDER.map(id => catHtml(state, model, id, intent)).join('')}</div>
      ${float ? `<span class="floatnum floatnum--${float.cls}" data-target="${float.target}">${e(float.text)}${float.sub ? `<small>${e(float.sub)}</small>` : ''}</span>` : ''}
      <div class="caption${model.caption ? ' is-show' : ''}" role="status">${e(model.caption)}</div>
    </main>
    ${dockHtml(state, model, preview, guide)}
    ${guide ? pointerHtml() : ''}
    ${model.endBanner ? `<div class="end-flash end-flash--${model.endBanner === 'VICTORY' ? 'win' : 'lose'}" role="status"><strong class="end-flash-title">${e(COPY.endTitle(model.endBanner))}</strong><span class="end-flash-sub">${e(COPY.endSub(model.endBanner))}</span></div>` : ''}
    <div class="sr-only" aria-live="polite">第 ${state.turn} 回合，火籽 ${state.energy}，鼠王血量 ${state.boss.hp}。</div>
  </div>`;
}
// 旧调用点/测试的兼容名；不再维护第二份模板。
export const renderBattleDesktop = renderBattle;
export const renderBattleMobile = renderBattle;

/** 说明有自己的空间；只在目标边缘画短箭头，不在战场上画教学连线。 */
export function positionTutorial(root: HTMLElement): void {
  const screen = root.querySelector<HTMLElement>('.battle-screen');
  const tip = screen?.querySelector<HTMLElement>('#walkthrough,#lesson');
  const focus = screen?.querySelector<HTMLElement>('#guide-focus');
  if (!screen || !tip || !focus) return;
  const kind = tip.dataset.guideAnchor;
  const selector = kind ? `[data-guide-target="${kind}"]` : tip.dataset.anchor;
  const target = selector ? screen.querySelector<HTMLElement>(selector) : null;
  if (!target) { focus.hidden = true; return; }
  screen.dataset.guideKind = kind ?? tip.dataset.lesson;
  const sr = screen.getBoundingClientRect();
  // 三猫的容器还包含大片透明区域，只取立绘与脚底信息。
  const cats = kind === 'cats' ? [...target.querySelectorAll('.cat-art,.cat-plate')] : [];
  const bounds = (cats.length ? cats : [target]).map(el => el.getBoundingClientRect());
  const pad = kind === 'topbar' ? 0 : 3;
  const left = Math.max(2, Math.min(...bounds.map(r => r.left)) - sr.left - pad);
  const top = Math.max(2, Math.min(...bounds.map(r => r.top)) - sr.top - pad);
  const right = Math.min(sr.width - 2, Math.max(...bounds.map(r => r.right)) - sr.left + pad);
  const bottom = Math.min(sr.height - 2, Math.max(...bounds.map(r => r.bottom)) - sr.top + pad);
  focus.hidden = right <= left || bottom <= top;
  focus.style.left = `${left}px`;
  focus.style.top = `${top}px`;
  focus.style.width = `${Math.max(0, right - left)}px`;
  focus.style.height = `${Math.max(0, bottom - top)}px`;
  // 箭头只贴住框边；出牌提示直接指向打出按钮，而不是从说明跨过战场。
  const button = kind === 'selection' ? target.querySelector('.play-card') : kind === 'topbar' ? target.querySelector('.battle-level') : null;
  if (button) {
    const r = button.getBoundingClientRect();
    const center = r.left + r.width / 2 - sr.left - left;
    focus.style.setProperty('--caret-x', `${Math.max(4, Math.min(right - left - 14, center - 5))}px`);
  } else focus.style.removeProperty('--caret-x');
  focus.dataset.edge = kind === 'topbar' || kind === 'boss' || top < 12 ? 'bottom' : 'top';
}
