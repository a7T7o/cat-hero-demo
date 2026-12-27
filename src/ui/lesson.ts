import type { EngineConfig, GameEvent } from '../domain';

export type LessonKey = 'basics' | 'burn' | 'log';
export interface LessonState {
  active: LessonKey | null;
  seen: LessonKey[];
  queue: LessonKey[];
  disabled: boolean;
  guidedStep: number | null;
  guidedSeen: number[];
  guideSkipped: boolean;
}
export const GUIDED_STEPS = [
  { target: 'topbar', title: '功能与回合', body: '这里是关卡与回合。左侧暂停可继续、重开或返回；右侧“详情”查看完整玩法规则。' },
  { target: 'boss', title: '鼠王血量与元素', body: '把鼠王血量打到 0 即可获胜。鼠王是风属性，火牌打它有 1.5 倍伤害。' },
  { target: 'intent', title: '先看鼠王要做什么', body: '这里预告本回合招式、锁定哪只猫与预计掉血；下方提示下一回合的动作。' },
  { target: 'cats', title: '三只猫各有作用', body: '名牌显示定位、护盾、被动和血量。虚线箭头指向被锁定的猫；选中支援牌时点活猫可换目标。' },
  { target: 'resource', title: '每回合 3 点能量', body: '底部能量（火籽）每回合重置为 3 点，不累积。卡牌左上角数字是费用。' },
  { target: 'hand', title: '选牌与出牌', body: '牌面已算入当前加成。单击选牌、双击打出，右键看说明；手牌多时左右滑动。', touchBody: '牌面已算入当前加成。轻点选牌，再点一次或点“打出”；长按看说明。手牌多时左右滑动。' },
  { target: 'selection', title: '确认效果与目标', body: '支援牌默认给被锁定或失血最多的猫，点其他活猫可换；攻击牌直接打鼠王。确认后点“打出”。' },
  { target: 'turn', title: '结束回合', body: '点“结束”让鼠王行动并进入下一回合。手里没有可出的牌时会自动结束回合。' },
] as const;
export function createLessonState(): LessonState {
  return { active: null, seen: [], queue: [], disabled: true, guidedStep: null, guidedSeen: [], guideSkipped: false };
}
function rememberGuide(state: LessonState, step: number): void {
  if (!state.guidedSeen.includes(step)) state.guidedSeen.push(step);
}
export function startGuidedWalkthrough(state: LessonState): void {
  if (state.guideSkipped || state.guidedSeen.includes(0)) return;
  state.disabled = false;
  state.guidedStep = 0;
}
/** 信息步骤只翻页，不触发出牌、结束、选目标等业务。 */
export function advanceGuidedWalkthrough(state: LessonState): void {
  const step = state.guidedStep;
  if (step === null) return;
  rememberGuide(state, step);
  const next = step < GUIDED_STEPS.length - 1 ? step + 1 : null;
  state.guidedStep = next;
  if (next === null) { state.disabled = true; showNextLesson(state); }
}
export function skipGuidedWalkthrough(state: LessonState): void {
  state.guidedStep = null;
  state.guideSkipped = true;
  state.disabled = true;
  state.active = null;
  state.queue = [];
}
/** 玩家已做过的动作不再要求重做；不绑定某张牌或某套组合。 */
export function guidedAction(state: LessonState, action: 'select' | 'play' | 'end' | 'cancel'): void {
  if (state.guidedStep === null) return;
  if (action === 'cancel') {
    if (state.guidedStep === 6) state.guidedStep = null;
    if (state.guidedStep === null) state.disabled = true;
    showNextLesson(state);
    return;
  }
  if (action === 'select' && state.guidedStep === 7) return;
  if (action === 'select' || action === 'play') {
    for (let step = 0; step <= 5; step++) rememberGuide(state, step);
    if (action === 'play') rememberGuide(state, 6);
    // 选牌不再自动跳到第 6 步，避免把攻击牌玩家卡在“换支援目标”提示里。
    state.guidedStep = null;
    state.disabled = true;
  } else {
    for (let step = 0; step < GUIDED_STEPS.length; step++) rememberGuide(state, step);
    state.guidedStep = null;
    state.disabled = true;
  }
}
export function syncGuidedWalkthrough(_state: LessonState, _noPlayable: boolean): void {
  // 无可出牌时直接由自动结束处理，不再弹出阻塞翻页提示。
}
export function queueLessons(state: LessonState, keys: readonly LessonKey[]): void {
  if (state.disabled || state.guideSkipped) return;
  for (const key of keys) {
    if (key !== state.active && !state.seen.includes(key) && !state.queue.includes(key)) state.queue.push(key);
  }
}
export function lessonsForEvents(events: readonly GameEvent[]): LessonKey[] {
  // 只在首次点燃 Boss 时给一条轻提示；普通出牌不反复弹窗打断战斗。
  return events.some(e => e.type === 'BURN_APPLIED') ? ['burn'] : [];
}
export function showNextLesson(state: LessonState): void {
  if (state.active || state.disabled || state.guidedStep !== null) return;
  const key = state.queue.shift();
  if (!key) return;
  state.active = key;
  state.seen.push(key);
}
export function dismissLesson(state: LessonState, skipAll = false): void {
  state.active = null;
  if (skipAll) { state.disabled = true; state.queue = []; state.guidedStep = null; }
  else showNextLesson(state);
}
export function lessonCopy(key: LessonKey, touch: boolean, config?: EngineConfig): { title: string; body: string; anchor: string } {
  switch (key) {
    case 'basics': return {
      title: '选牌与查看',
      body: touch ? '轻点提起手牌，再点一次或点“打出”；长按看说明。点猫可换支援目标。' : '单击提起手牌，双击打出；右键看说明。支援牌点活猫可换目标。',
      anchor: '.hand-panel',
    };
    case 'burn': return { title: '鼠王被点燃了', body: `每回合末鼠王行动前先受到 ${config?.burn.bossDamagePerTick ?? 3} 点燃烧伤害，持续 ${config?.burn.ticksPerApplication ?? 2} 回合；燃烧中打出喵神降临基础 +10。`, anchor: '[data-boss-status]' };
    case 'log': return { title: '战斗日志', body: '这里实时记录伤害、护盾、治疗与燃烧，点开可看完整历史。', anchor: '.battle-log' };
  }
}
