import { COPY } from '../../data/presentation/copy';
import { WORLD } from '../../data/presentation/world';
import { icon } from '../icons';
import { escapeHtml as e } from '../dom';
import type { AppModel } from '../types';

export function renderTransition(model: AppModel): string {
  return `<div class="transition${model.transitionOpen ? ' is-open' : ''}" data-scene="transition">
    <div class="trans-bg" aria-hidden="true">${icon('scene/hall', 'scene-art')}</div>
    <div class="trans-door trans-door--l" aria-hidden="true"></div>
    <div class="trans-door trans-door--r" aria-hidden="true"></div>
    <div class="trans-glow" aria-hidden="true"></div>
    <div class="trans-title">
      <div class="trans-a">${e(COPY.transitionTitleA)}</div>
      <div class="trans-b">${e(COPY.transitionTitleB)}</div>
    </div>
    <div class="trans-cats" aria-hidden="true">
      <span class="tcat tcat--white">${icon('cat/white')}</span>
      <span class="tcat tcat--black">${icon('cat/black')}</span>
      <span class="tcat tcat--orange">${icon('cat/orange')}</span>
    </div>
    <div class="trans-boss" aria-hidden="true">${icon('boss/rat')}</div>
    <button type="button" class="trans-hit" data-action="skip-transition" data-focus="scene-transition"><span class="trans-skip">${e(COPY.transitionSkip)}</span></button>
  </div>`;
}

export function transitionMarkup(): string {
  return `<div class="trans-mark" aria-hidden="true">${WORLD.hallName}</div>`;
}
