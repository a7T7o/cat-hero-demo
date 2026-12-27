import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/domain';
import { EFFECTIVE_CONFIG as CFG } from '../../src/data/tuning';
import { advanceGuidedWalkthrough, createLessonState, dismissLesson, guidedAction, lessonsForEvents, lessonCopy, queueLessons, showNextLesson, skipGuidedWalkthrough, startGuidedWalkthrough, syncGuidedWalkthrough } from '../../src/ui/lesson';
import { renderBattle } from '../../src/ui/scenes/Battle';
import type { AppModel } from '../../src/ui/types';

function model(portrait: boolean): AppModel {
  const game = createInitialState(20261221, 1, CFG);
  return { scene:'battle', overlay:null, game, display:game, animating:false, busyLabel:'', selected:null, targetCat:null,
    feedback:'', caption:'', captionKey:0, float:null, lastBossHit:null, bossGhost:null, endBanner:null, shaking:false,
    bossHit:false, bossCharge:false, bossHeavy:false, bossDead:false, bossEye:null, catHit:null, catFlash:{}, flashing:false,
    prefs:{sound:false,reduced:false,flash:false,remindEnd:true}, lesson:createLessonState(), touchInput:portrait,
    rulesPage:1, inspectKey:null, transitionOpen:false, confirmEnd:false, lastReturn:null, config:CFG };
}

describe('事件式短教学', () => {
  it('默认不自动开启教学；手动开启后一次只显示一条，跳过后不再排队', () => {
    const s=createLessonState();
    expect(s.disabled).toBe(true);
    queueLessons(s,['log','burn']);
    expect(s.queue).toEqual([]);
    s.disabled=false;
    queueLessons(s,['log','burn','log']);
    expect(s.queue).toEqual(['log','burn']);
    showNextLesson(s); expect(s.active).toBe('log');
    dismissLesson(s); expect(s.active).toBe('burn');
    dismissLesson(s,true); queueLessons(s,['log']);
    expect(s.active).toBeNull(); expect(s.queue).toEqual([]); expect(s.disabled).toBe(true);
  });
  it('手势教学区分桌面双击/右键和触屏轻点/长按', () => {
    expect(lessonCopy('basics',false).body).toContain('双击打出；右键看说明');
    expect(lessonCopy('basics',true).body).toContain('长按看说明');
  });
  it('战报教学说明点开可看完整历史', () => {
    expect(lessonCopy('log',true).body).toContain('完整历史');
  });
  it('只在首次点燃鼠王时给一条燃烧轻提示；猫倒下减能不再触发额外教学', () => {
    const state=createInitialState(20261221,1,CFG);
    const down={type:'CAT_DOWNED',targetCatId:'black',turn:3,seq:1,generation:1} as const;
    const started={type:'TURN_STARTED',turn:4,energy:3,seq:2,generation:1} as const;
    expect(lessonsForEvents([down,started])).toEqual([]);
    expect(lessonsForEvents([{type:'BURN_APPLIED'} as never])).toEqual(['burn']);
    expect(state.energy).toBe(3);
  });
});

describe('可跳过的界面指认，不替玩家操作',()=>{
  it('翻完全部 8 步信息页后自动结束，不要求出指定组合，也不自动重开',()=>{
    const l=createLessonState();startGuidedWalkthrough(l);
    for(let i=0;i<7;i++){expect(l.guidedStep).toBe(i);advanceGuidedWalkthrough(l);}
    expect(l.guidedStep).toBe(7);advanceGuidedWalkthrough(l);
    expect(l.guidedStep).toBeNull();expect(l.disabled).toBe(true);
    expect(l.guidedSeen).toEqual([0,1,2,3,4,5,6,7]);
    startGuidedWalkthrough(l);expect(l.guidedStep).toBeNull();
  });
  it('跳过界面指引后不再弹出事件提示',()=>{
    const l=createLessonState();startGuidedWalkthrough(l);queueLessons(l,['burn','log']);
    showNextLesson(l);expect(l.active).toBeNull();
    skipGuidedWalkthrough(l);expect(l.active).toBeNull();expect(l.disabled).toBe(true);
    queueLessons(l,['burn']);expect(l.active).toBeNull();expect(l.queue).toEqual([]);
  });
  it('玩家自己选牌或出牌即视为掌握操作，直接收起指引并记已完成步骤',()=>{
    const l=createLessonState();startGuidedWalkthrough(l);guidedAction(l,'select');
    expect(l.guidedStep).toBeNull();expect(l.disabled).toBe(true);
    expect(l.guidedSeen).toEqual([0,1,2,3,4,5]);
    guidedAction(l,'select');expect(l.guidedStep).toBeNull();
    const l2=createLessonState();startGuidedWalkthrough(l2);guidedAction(l2,'play');
    expect(l2.guidedStep).toBeNull();expect(l2.guidedSeen).toContain(6);
  });
  it('无可出牌时交给自动结束逻辑处理，不弹阻塞翻页提示',()=>{
    const l=createLessonState();startGuidedWalkthrough(l);
    syncGuidedWalkthrough(l,true);expect(l.guidedStep).toBe(0);
    guidedAction(l,'end');expect(l.guidedStep).toBeNull();expect(l.guidedSeen).toHaveLength(8);
    syncGuidedWalkthrough(l,true);expect(l.guidedStep).toBeNull();
  });
  it('取消指引在当前步清掉状态且不记为已完成',()=>{
    const l=createLessonState();startGuidedWalkthrough(l);
    l.guidedStep=6;guidedAction(l,'cancel');
    expect(l.guidedStep).toBeNull();expect(l.disabled).toBe(true);expect(l.guidedSeen).not.toContain(6);
  });
  it('竖屏选铁尾给白猫：确认栏是唯一指认目标，不画第二根战场连线或在猫脸上叠数值',()=>{
    const m=model(true);m.selected='tail_guard_2';m.targetCat='white';m.lesson.guidedStep=6;
    const html=renderBattle(m);
    expect(html).toContain('id="walkthrough" data-guide-step="6" data-guide-anchor="selection"');
    expect(html.match(/data-guide-target="selection"/g)).toHaveLength(1);
    expect(html.match(/data-guide-slot/g)).toHaveLength(1);
    expect(html).toContain('class="guide-caret"');
    expect(html).toContain('data-aim-target="orange"');
    expect(html).toContain('白猫 实际 +12 护盾');
    expect(html).not.toMatch(/guide-arrow|support-preview/);
    expect(m.game.energy).toBe(3);expect(m.game.cats.white.shield).toBe(0);
  });
  it('指引第 7 步（结束回合）时查看手牌不会打断当前步骤',()=>{
    const l=createLessonState();l.guidedStep=7;guidedAction(l,'select');
    expect(l.guidedStep).toBe(7);
    advanceGuidedWalkthrough(l);expect(l.guidedStep).toBeNull();
  });
  it('手动结束略过剩余信息，下一回合不再突然要求回看已做过的步骤',()=>{
    const l=createLessonState();startGuidedWalkthrough(l);guidedAction(l,'end');
    expect(l.guidedStep).toBeNull();expect(l.guidedSeen).toHaveLength(8);
  });
});

describe('战斗屏自适应共用模板', () => {
  it('鼠标与触屏共用一份初始战斗结构，不由输入类型决定横竖模板', () => {
    const mouse=renderBattle(model(false)), touch=renderBattle(model(true));
    expect(mouse).toBe(touch);
    for (const html of [mouse,touch]) {
      expect(html).toContain('class="battle-dock"'); expect(html).toContain('class="battle-log"');
      expect(html).toContain('class="hand-scroller"'); expect(html).toContain('class="resource-control"');
      expect(html).not.toContain('hn-feed'); expect(html).not.toContain('tut-plans');
    }
  });
  it('开局指引不再使用一段过长总览；事件提示保留', () => {
    const m=model(false);m.lesson.guidedStep=0;const html=renderBattle(m);
    expect(html).toContain('战斗开始');
    expect(html).toContain('功能与回合');
    expect(html).toContain('跳过指引');
    expect(html).toContain('id="guide-focus"');
  });
  it('提示占独立区域并保留可操作的手牌和回合按钮', () => {
    const m=model(true);m.lesson.guidedStep=5;
    const html=renderBattle(m);
    expect(html).toContain('class="guide-slot" data-guide-slot');
    expect(html).toContain('class="guide-caret"');
    expect(html).toContain('class="guide-visuals"');
    expect(html).toContain('class="hand-scroller"');
    expect(html).toContain('data-action="end"');
  });
  it('暂停层打开时暂隐提示且不重置指引', () => {
    const m=model(false);m.lesson.guidedStep=2;m.overlay='exit';
    expect(renderBattle(m)).not.toContain('id="walkthrough"');
    m.overlay=null;
    expect(renderBattle(m)).toContain('data-guide-anchor="intent"');
  });
});
