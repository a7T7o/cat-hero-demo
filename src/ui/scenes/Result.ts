import { COPY } from '../../data/presentation/copy';
import { WORLD, CAT_ORDER } from '../../data/presentation/world';
import { icon } from '../icons';
import { escapeHtml as e } from '../dom';
import { resultSummary } from '../present/views';
import type { AppModel } from '../types';

export function resultBody(model: AppModel): string {
  const state = model.game;
  const r = resultSummary(state, model.config);
  const win = r.result === 'VICTORY';
  const remainHp = CAT_ORDER.reduce((sum, id) => sum + r.cats[id].hp, 0);
  const maxHpSum = model.config.cats.reduce((sum, c) => sum + c.maxHp, 0);
  const title = COPY.resultTitle[r.result];
  const sub = COPY.resultSub[r.result];
  const iconId = win ? 'fx/ember' : r.result === 'DEFEAT_TIMEOUT' ? 'intent/heavy' : 'fx/spark';
  const cats = CAT_ORDER.map(id => {
    const def = model.config.cats.find(c => c.id === id)!;
    const c = r.cats[id];
    const pct = c.alive ? Math.max(0, Math.min(100, Math.round((c.hp / def.maxHp) * 100))) : 0;
    return `<div class="r-cat r-cat--${id}${c.alive ? '' : ' is-down'}">${icon(`cat/${id}`)}<span class="r-cat-info"><span class="r-cat-name">${e(WORLD.shortCat[id])}</span><span class="r-hpbar" aria-hidden="true"><i style="width:${pct}%"></i></span></span><span class="r-cat-hp">${c.alive ? `命 ${c.hp}/${def.maxHp}` : e(COPY.catDownLabel)}</span></div>`;
  }).join('');
  const body = `<main class="result-card${win ? ' is-win' : ' is-lose'}" aria-labelledby="result-title" data-result="${r.result}">
    <div class="r-ribbon" aria-hidden="true"><span></span><b>${COPY.resultRibbon[r.result]}</b><span></span></div>
    <div class="r-top">
      <div class="r-badge"><span class="r-badge-ring" aria-hidden="true"></span>${icon(iconId)}</div>
      <div class="r-heading">
        <div class="r-eyebrow">${win ? `第 ${r.turn} 响 · 发条断了` : r.result === 'DEFEAT_WIPE' ? `第 ${r.turn} 响 · 三盏灯熄灭` : '十响走完 · 发条回满'}</div>
        <h2 id="result-title">${e(title)}</h2>
        <p class="r-sub">${e(sub)}</p>
      </div>
      <div class="r-seal" aria-hidden="true">${COPY.resultSeal[r.result]}</div>
    </div>
    <div class="r-mid">
      <div class="r-box"><div class="r-k"><i class="r-dot r-dot--amber"></i>${e(COPY.resultEndedLabel)}</div><div class="r-v">${COPY.resultEnded(r.turn)}</div></div>
      <div class="r-box"><div class="r-k"><i class="r-dot r-dot--red"></i>${e(COPY.resultDealtLabel)}</div><div class="r-v">${COPY.resultDealt(r.dealt)}</div></div>
      <div class="r-box"><div class="r-k"><i class="r-dot r-dot--blue"></i>${e(COPY.resultTakenLabel)}</div><div class="r-v">${COPY.resultTaken(r.taken)}</div></div>
      <div class="r-box"><div class="r-k"><i class="r-dot r-dot--green"></i>${e(COPY.resultRemainLabel)}</div><div class="r-v">${COPY.resultRemain(remainHp, maxHpSum)}</div></div>
    </div>
    <div class="r-label">${e(COPY.resultCatsLabel)}</div>
    <div class="r-cats">${cats}</div>
    <div class="r-stats">${icon('fx/gear')}<span>${COPY.resultShieldAbsorbed(r.absorbed)} · ${COPY.resultTopCard(r.topCard, r.topCount)} · ${COPY.resultMaxHit(r.maxHit, r.maxHitBy)}</span></div>
    ${r.routeTags.length ? `<div class="r-tags" role="group" aria-label="这一局的特点">${r.routeTags.map(t => `<span class="r-tag"><b>${e(t.label)}</b>${e(t.text)}</span>`).join('')}</div>` : ''}
    <div class="r-quote"><span class="r-quote-mark" aria-hidden="true">“</span><span>${e(r.quote)}</span></div>
    <div class="r-foot">
      <button type="button" class="btn btn--main r-again" data-action="result-again" data-focus="result-again" aria-label="${e(COPY.resultAgainAria)}">${e(COPY.resultAgain)}</button>
      <button type="button" class="btn btn--ghost r-forecourt" data-action="result-forecourt" data-focus="result-forecourt">${e(COPY.resultForecourt)}</button>
    </div>
    <span class="r-small">${e(COPY.resultSmall)}</span>
  </main>`;
  return `<div class="resultwrap${win ? '' : ' is-lose'}" data-result="${r.result}">${body}</div>`;
}

export function renderResult(model: AppModel): string {
  const state = model.display;
  // 结算背景：战场舞台（保持终局姿态）+ 结算牌
  const endText = state.result === 'VICTORY' ? '发条断了' : state.result === 'DEFEAT_WIPE' ? '三灯皆灭' : '发条上满';
  return `<div class="screen hall result-scene${state.result === 'VICTORY' ? ' is-win' : ' is-lose'}" data-scene="result" data-result="${state.result ?? ''}" data-turn="${state.endedOnTurn ?? state.turn}" data-boss-hp="${state.boss.hp}" data-dealt="${state.stats.damageDealtToBoss}" data-taken="${state.stats.damageTakenHp}" data-absorbed="${state.stats.shieldAbsorbed}">
    <div class="result-stage" aria-hidden="true">
      <div class="result-stage-bg">${icon('scene/hall', 'scene-art')}</div>
      <div class="result-stage-fire">${icon('fx/ember')}</div>
      <div class="result-stage-cats">
        ${CAT_ORDER.map(id => `<span class="result-stage-cat result-stage-cat--${id}${state.cats[id].alive ? '' : ' is-down'}">${icon(`cat/${id}`)}</span>`).join('')}
      </div>
      <div class="result-stage-boss${state.result === 'VICTORY' ? ' is-dead' : ''}">${icon('boss/rat')}</div>
      <div class="result-stage-mark">${e(endText)}</div>
    </div>
    ${resultBody(model)}
    <div class="sr-only" aria-live="polite">结算：${e(endText)}，第 ${state.endedOnTurn ?? state.turn} 响。</div>
  </div>`;
}
