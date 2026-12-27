import { getCardDef } from '../../domain';
import type { CardDef, CatId, EngineConfig } from '../../domain';
import { COPY } from '../../data/presentation/copy';
import { WORLD, CAT_ORDER } from '../../data/presentation/world';
import { rulesPages } from '../../data/presentation/rulesCards';
import { icon } from '../icons';
import { escapeHtml as e } from '../dom';
import { logGroups, cardFaceValue, openingPreviewState } from '../present/views';
import type { AppModel, Overlay } from '../types';
import { cardFaceRules } from './rulesFig';

function cardDetails(def: CardDef, config: EngineConfig): string {
  if (def.category === 'shield') return `给一只活猫增加 ${def.shieldBase} 护盾，上限 ${config.shield.perCatCap}，跨回合保留。默认给鼠王本回合锁定的猫；蓄力回合没有锁定目标时，默认给当前血量最低的活猫。选中后点其他活猫可换。${def.id === 'water_veil' ? '同时清除目标已有的燃烧。当前鼠王没有点燃猫的招式，正常对局没有需要清除的猫燃烧；没有新增敌方点燃招式。' : ''}`;
  if (def.category === 'heal') return `回复 ${def.healBase} 血量，白猫存活时额外 +${def.whiteBonus}。默认选失血比例最多的活猫；选中后点其他猫可换。治疗不超过上限，不复活倒下的猫。`;
  const extra = def.id === 'fire_claw' ? `命中后点燃鼠王 ${config.burn.ticksPerApplication} 次，每回合末 −${config.burn.bossDamagePerTick}，在鼠王攻击前结算。再次点燃刷新次数。`
    : def.id === 'wind_blade' ? '伤害结算后抽 1 张。先离手再抽牌，不会因风刃自身爆牌。'
    : def.id === 'miao_descend' ? `鼠王燃烧时基础伤害再 +${'conditionalBaseBonus' in def ? def.conditionalBaseBonus : 0}，不会清除燃烧。` : '';
  return `基础伤害 ${def.damageBase}。火打风 ×1.5，风打风与物理 ×1；伤害有 ${config.random.damagePercent.min}%–${config.random.damagePercent.max}% 浮动。同回合第 ${config.combo.damageCardThreshold} 张伤害牌起 +${config.combo.bonus}；黑猫存活且目标受击前低于半血，再 +${config.passives.black.bonus}。${extra}`;
}
function bossDetails(config: EngineConfig): string {
  const n = config.boss.cycle.find(c => c.turnType === 'normal')!;
  const h = config.boss.cycle.find(c => c.turnType === 'heavy')!;
  return `按普攻→蓄力→重击循环。普攻 ${'damage' in n ? n.damage : 0}，锁定当前生命最多的猫；蓄力不攻击；重击基础 ${'baseDamage' in h ? h.baseDamage : 0}，蓄力后 ${'chargedDamage' in h ? h.chargedDamage : 0}，锁定生命最少的猫。意图刷新后，加盾、治疗不改变已锁定对象。燃烧在鼠王攻击前结算。`;
}

function rulesOverlay(model: AppModel): string {
  const page = Math.min(6, Math.max(1, model.rulesPage));
  const rp = rulesPages(model.config)[page - 1]!;
  const fig = `<div class="rfig">${cardFaceRules(rp.fig, model.config)}</div>`;
  return `${fig}<div class="rules-txt-inner">${rulesTextOnly(model)}</div>`;
}

function logOverlay(model: AppModel): string {
  const groups = logGroups(model.animating ? model.display : model.game, model.config);
  if (!groups.length) return `<p class="log-empty">${e(COPY.logEmpty)}</p>`;
  return groups.slice().reverse().map(g => `<div class="log-group"><h4>${e(g.title)}</h4>${g.lines.map(l => `<div class="log-line${l.tone ? ` is-${l.tone}` : ''}">${e(l.text)}</div>`).join('')}</div>`).join('');
}

function settingsOverlay(model: AppModel): string {
  const p = model.prefs;
  const sw = (on: boolean, action: string, label: string, note: string) => `<div class="setrow"><span class="setlabel">${e(label)}<small>${e(note)}</small></span><button type="button" class="switch${on ? ' is-on' : ''}" data-action="${action}" data-focus="${action}" role="switch" aria-checked="${on}" aria-label="${e(label)}"></button></div>`;
  return `${sw(p.sound, 'toggle-sound', COPY.setSound, COPY.setSoundNote)}
    ${sw(p.reduced, 'toggle-reduced', COPY.setReduced, COPY.setReducedNote)}
    ${sw(p.flash, 'toggle-flash', COPY.setFlash, COPY.setFlashNote)}
    ${sw(p.remindEnd, 'toggle-remind', COPY.setRemind, COPY.setRemindNote)}
    <div class="about">${e(COPY.aboutLine(model.game.seed))}</div>`;
}

function pileOverlay(model: AppModel): string {
  // 和手牌底栏使用同一帧状态：停在演出中时不提前显示下一回合已抽的牌。
  const state = model.display;
  const name = (id: string) => getCardDef(id, model.config)?.name ?? id;
  const drawList = state.deck.map(id => `<div class="pilecard">${icon(`card/${getCardDef(id, model.config)!.id}`)}<span class="c">${e(name(id))}</span><span class="s">${getCardDef(id, model.config)!.cost} 火籽</span></div>`).join('') || `<div class="pilecard">${e(COPY.pileEmpty)}</div>`;
  const discardList = state.discard.map(id => `<div class="pilecard">${icon(`card/${getCardDef(id, model.config)!.id}`)}<span class="c">${e(name(id))}</span><span class="s">${getCardDef(id, model.config)!.cost} 火籽</span></div>`).join('') || `<div class="pilecard">${e(COPY.pileEmpty)}</div>`;
  return `<div class="pilecols">
    <div class="pilecol"><h4>${e(COPY.pileDeckHead(state.deck.length))}</h4>${drawList}</div>
    <div class="pilecol"><h4>${e(COPY.pileDiscardHead(state.discard.length))}</h4>${discardList}<div class="about">${e(COPY.pileDeckNote)}</div></div>
  </div>`;
}

function inspectOverlay(model: AppModel): string {
  const key = model.inspectKey ?? 'card:claw';
  const state = model.scene === 'forecourt' ? openingPreviewState(model.game, model.config) : model.display;
  if (key.startsWith('card:')) {
    const id = key.slice(5);
    // 前庭与右键入口传牌型；历史/实例入口也可使用 claw_1。不要把两者混入规则校验。
    const def = model.config.cards.find(card => card.id === id) ?? getCardDef(id, model.config);
    if (!def) return '';
    const face = cardFaceValue(state, def, model.config);
    const elName = { physical: '物理', fire: '火', wind: '风', water: '水', natural: '自然' }[def.element];
    const kind = def.category === 'damage' ? '伤害' : def.category === 'shield' ? '护盾' : '治疗';
    const stat = def.category === 'damage' ? `${def.damageBase} 基础伤害` : def.category === 'shield' ? `+${def.shieldBase} 护盾` : `+${def.healBase} 基础血量（白猫存活 +${def.whiteBonus}）`;
    return `<div class="insp"><div class="bigart">${icon(`card/${def.id}`)}</div><div><h3>${e(def.name)}</h3>
      <div class="kv"><span class="kvchip">${def.cost} 火籽</span><span class="kvchip">${e(elName)} · ${e(kind)}</span><span class="kvchip">×${def.copies} 张</span><span class="kvchip">${e(stat)}</span></div>
      <div class="one">${e(`当前预览：${face.main}；${face.detail}`)}</div>
      <div class="more">${e(cardDetails(def, model.config))}</div></div></div>`;
  }
  if (key === 'boss') {
    const b = state.boss;
    return `<div class="insp"><div class="bigart">${icon('boss/rat')}</div><div><h3>${e(WORLD.bossName)}</h3>
      <div class="kv"><span class="kvchip">风</span><span class="kvchip">${b.maxHp} 命</span><span class="kvchip">现在 ${b.hp}</span>${b.burningTicks ? `<span class="kvchip">燃烧 ${b.burningTicks} 跳</span>` : ''}</div>
      <div class="more">${e(bossDetails(model.config))}</div></div></div>`;
  }
  const id = key.slice(4) as CatId;
  const def = model.config.cats.find(c => c.id === id);
  if (!def) return '';
  const st = state.cats[id];
  return `<div class="insp"><div class="bigart">${icon(`cat/${id}`)}</div><div><h3>${e(def.name)}</h3>
    <div class="kv"><span class="kvchip">${e(WORLD.catClass[id])}</span><span class="kvchip">命 ${st.hp} / ${def.maxHp}</span><span class="kvchip">壳 ${st.shield}</span>${st.alive ? '' : `<span class="kvchip">${e(COPY.catDownLabel)}</span>`}</div>
    <div class="one">${e(WORLD.catInstinct[id])}</div>
    <div class="more">${e(COPY.catPassiveFull(id, model.config))}<br><br>${e(COPY.catDownNote)}</div></div></div>`;
}

function exitOverlay(model: AppModel): string {
  return `<div class="exitp"><p>${e(COPY.exitBody(model.display.turn))}</p>
    <div class="exitbtns">
      <button type="button" class="btn btn--main" data-action="close-overlay" data-focus="exit-continue">${e(COPY.exitContinue)}</button>
      <button type="button" class="btn btn--paper" data-action="exit-forecourt" data-focus="exit-forecourt">${e(COPY.exitForecourt)}</button>
      <button type="button" class="btn btn--ghost" data-action="exit-restart" data-focus="exit-restart">${e(COPY.exitRestart)}</button>
    </div></div>`;
}

const TITLES: Record<Exclude<Overlay, null>, string> = {
  rules: COPY.openRules, log: COPY.logTitle, set: COPY.settingsTitle, pile: COPY.pileTitle,
  inspect: COPY.inspectTitle, exit: COPY.exitTitle,
};

export function renderOverlay(model: AppModel): string {
  const ov = model.overlay;
  if (!ov) return '';
  let body = '';
  if (ov === 'rules') body = rulesOverlay(model);
  else if (ov === 'log') body = logOverlay(model);
  else if (ov === 'set') body = settingsOverlay(model);
  else if (ov === 'pile') body = pileOverlay(model);
  else if (ov === 'inspect') body = inspectOverlay(model);
  else if (ov === 'exit') body = exitOverlay(model);
  const titleId = ov === 'rules' ? 'rules-page-title' : 'dialog-title';
  return `<div class="overlay is-show" data-overlay="${ov}" data-dismiss="backdrop contextmenu"><div class="panel w-${ov}" data-overlay-panel role="dialog" aria-modal="true" aria-labelledby="${titleId}"><div class="phead"><span class="ptitle" id="dialog-title">${e(TITLES[ov])}</span><button type="button" class="xbtn" data-action="close-overlay" data-focus="overlay-close" aria-label="${e(COPY.overlayClose)}">×</button></div><div class="pbody" tabindex="0" data-focus="overlay-body" role="region" aria-label="${e(TITLES[ov])}内容">${body}</div></div></div>`;
}

/** 桌面规则面板的右侧文字部分（左侧图由 rulesFig 渲染）。 */
export function rulesTextOnly(model: AppModel): string {
  const page = Math.min(6, Math.max(1, model.rulesPage));
  const rp = rulesPages(model.config)[page - 1]!;
  const dots = rulesPages(model.config).map(p => `<i class="${p.page === page ? 'is-on' : ''}"></i>`).join('');
  return `<h3 class="rules-h" id="rules-page-title">${e(rp.heading)}</h3><p class="rules-lead">${e(rp.lead)}</p>
    <ul>${rp.notes.map(n => `<li>${e(n)}</li>`).join('')}</ul>
    <div class="rules-foot"><span class="rules-dots" aria-hidden="true">${dots}</span><span class="rules-nav">
      ${page > 1 ? `<button type="button" class="btn btn--ghost btn--sm" data-action="rules-prev" data-focus="rules-prev">上一页</button>` : ''}
      ${page < 6 ? `<button type="button" class="btn btn--main btn--sm" data-action="rules-next" data-focus="rules-next">下一页 ${page}/6</button>` : `<button type="button" class="btn btn--main btn--sm" data-action="close-overlay" data-focus="rules-done">知道了</button>`}
    </span></div><span class="sr-only">第 ${page} 页，共 6 页</span>`;
}
