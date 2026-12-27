import type { CatId } from '../../domain';
import { COPY } from '../../data/presentation/copy';
import { WORLD, CAT_ORDER } from '../../data/presentation/world';
import { cardFaceValue, cardTargetText, openingPreviewState } from '../present/views';
import { icon } from '../icons';
import { escapeHtml as e } from '../dom';
import type { AppModel } from '../types';

const stackOrder = ['claw', 'fire_claw', 'miao_descend', 'wind_blade', 'tail_guard', 'water_veil', 'healing_purr'] as const;

function forecourtCard(cardTypeId: string, count: number, model: AppModel): string {
  const def = model.config.cards.find(c => c.id === cardTypeId)!;
  // 局外展示开局条件，不能把上一局残血/阵亡被动带回备战牌面。
  const opening = openingPreviewState(model.game, model.config);
  const face = cardFaceValue(opening, def, model.config);
  const target = cardTargetText(def.id, model.config).replace('目标：', '');
  return `<div class="cardstack">
    ${count > 1 ? `<span class="card back card--${def.element}" aria-hidden="true"></span>` : ''}
    <button type="button" class="fc-card card card--${def.element}" data-action="inspect" data-key="card:${cardTypeId}" data-focus="fc-card-${cardTypeId}" aria-label="查看牌：${e(def.name)}，共 ${count} 张" draggable="false">
      <span class="card-cost">${def.cost}</span>
      <span class="card-type">${cardTypeId === 'water_veil' ? `${icon('elem/water')}水 · 护盾` : cardTypeId === 'tail_guard' ? `${icon('elem/physical')}物理 · 护盾` : cardTypeId === 'healing_purr' ? `${icon('elem/natural')}自然 · 治疗` : cardTypeId === 'fire_claw' || cardTypeId === 'miao_descend' ? `${icon('elem/fire')}火 · 伤害` : cardTypeId === 'wind_blade' ? `${icon('elem/wind')}风 · 伤害` : `${icon('elem/physical')}物理 · 伤害`}</span>
      <span class="card-ill">${icon(`card/${cardTypeId}`)}</span>
      <span class="card-name">${e(def.name)}</span>
      <strong class="fc-card-main">${e(face.main)}</strong>
      <span class="card-text">${e(face.detail)}</span>
      <span class="fc-card-target">${e(target)}</span>
    </button>
    <span class="card-count" aria-hidden="true">×${count}</span>
  </div>`;
}

export function renderForecourt(model: AppModel): string {
  const { config, lastReturn } = model;
  const cats = CAT_ORDER.map((id: CatId) => {
    const def = config.cats.find(c => c.id === id)!;
    return `<button type="button" class="fc-cat fc-cat--${id}" data-action="inspect" data-key="cat:${id}" data-focus="fc-cat-${id}" aria-label="查看${e(def.name)}：${e(COPY.catPassiveFull(id, config))}">
      <span class="fc-cat-role">${e(WORLD.catRole[id])}</span>
      <span class="fc-cat-pad" aria-hidden="true"></span>
      <span class="fc-cat-art">${icon(`cat/${id}`)}</span>
      <span class="fc-cat-plate">
        <strong>${e(def.name)}</strong>
        <span class="fc-cat-inst">${e(WORLD.catInstinct[id])}</span>
        <span class="fc-cat-hp">${icon('fx/heart')}命 ${def.maxHp}</span>
      </span>
    </button>`;
  }).join('');
  const cards = stackOrder.map(id => forecourtCard(id, config.cards.find(c => c.id === id)!.copies, model)).join('');
  const returnLine = lastReturn ? `<div class="fc-return">${e(COPY.forecourtTurnReturn(lastReturn.turn, lastReturn.result === 'VICTORY', lastReturn.topCard, lastReturn.topCount))}</div>` : '';
  return `<div class="forecourt${lastReturn ? ' has-return' : ''}" data-scene="forecourt" data-seed="${model.game.seed}" data-turn="${model.game.turn}">
    <div class="fc-bg" aria-hidden="true"><div class="fc-bg-wide">${icon('scene/forecourt', 'scene-art')}</div><div class="fc-bg-tall">${icon('scene/forecourt-mobile', 'scene-art')}</div></div>
    <header class="fc-head">
      <div class="fc-kicker">${e(COPY.forecourtKicker)}</div>
      <h1 class="fc-title">${e(WORLD.titleMain)}<span class="fc-dot">${e(WORLD.titleDot)}</span>${e(WORLD.titleSub)}</h1>
      <p class="fc-sub">${e(WORLD.subtitle)}</p>
      <p class="fc-lore">${e(WORLD.lore)}</p>
    </header>
    <div class="fc-topright">
      <button type="button" class="tbtn" data-action="open-rules" data-focus="fc-rules">${icon('misc/info')}这怎么玩</button>
      <button type="button" class="tbtn" data-action="open-set" data-focus="fc-set">${icon('fx/gear')}声音与动态</button>
    </div>
    <section class="fc-cats" aria-label="出发的三只猫">${cats}</section>
    <section class="fc-deck" aria-label="这次带的十二张牌">
      <h2 class="fc-deck-title">${e(COPY.deckTitle)}</h2>
      <p class="fc-deck-sub">${e(COPY.deckSub)}</p>
      <div class="fc-fan" id="fc-fan">${cards}</div>
    </section>
    <div class="fc-start">
      ${returnLine}
      <button type="button" class="btn-start" data-action="start" data-focus="start">${icon('fx/ember')}点亮炉火，开始试炼</button>
      <span class="fc-start-hint">${e(COPY.startHintOnce)}</span>
    </div>
    <footer class="fc-foot">共 12 张牌 · 每回合 3 点能量 · 固定开局种子 ${model.game.seed} · 原创静态小游戏</footer>
  </div>`;
}
