import { applyBossAttackToCat, chooseHealTarget, createInitialState, DEFAULT_SEED, endTurn, getCardDef, playCard, previewCard, previewIntent } from '../domain';
import type { CatId, CommandResult, EngineConfig, GameEvent, GameState } from '../domain';
import { COPY } from '../data/presentation/copy';
import { WORLD } from '../data/presentation/world';
import { playSfx, setSoundEnabled } from '../audio/sfx';
import { renderForecourt } from './scenes/Forecourt';
import { renderTransition } from './scenes/Transition';
import { noPlayableCards, positionAimLines, positionTutorial, renderBattle } from './scenes/Battle';
import { renderResult } from './scenes/Result';
import { renderOverlay } from './overlays/Overlays';
import { advanceGuidedWalkthrough, createLessonState, dismissLesson, GUIDED_STEPS, guidedAction, lessonsForEvents, queueLessons, showNextLesson, skipGuidedWalkthrough, startGuidedWalkthrough, syncGuidedWalkthrough } from './lesson';
import { endTurnStages } from './fx/queue';
import type { AppModel, Overlay } from './types';

const AUTO_END_MS = 1100;
function reducedMotion(): boolean { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }

export function mountGame(root: HTMLElement, config: EngineConfig): () => void {
  let generation = 1, hasEntered = false, fast = 1;
  let autoTimer: number | null = null, transitionTimer: number | null = null;
  let captionTimer: number | null = null, longPressTimer: number | null = null;
  let pendingSleep: { timer: number; resolve: () => void } | null = null;
  let lastCardClick: { id: string; at: number } | null = null;
  let ignoredClick: { pointerId: number; until: number } | null = null;
  let lastEndAt = -Infinity;
  let focusBeforeOverlay: string | null = null;
  let pointer: { id: number; x: number; y: number; scrollX: number; scrollY: number; scroller: HTMLElement | null; log: HTMLElement | null; type: string; moved: boolean; held: boolean } | null = null;
  let overlayPress: { x: number; y: number; ov: Overlay } | null = null;
  let userChangedMotion = false;
  const game = createInitialState(DEFAULT_SEED, generation, config);
  const model: AppModel = {
    scene:'forecourt', overlay:null, game, display:structuredClone(game), animating:false, busyLabel:'', selected:null,
    targetCat:null, feedback:'', caption:'', captionKey:0, float:null, lastBossHit:null, bossGhost:null, endBanner:null,
    shaking:false, bossHit:false, bossCharge:false, bossHeavy:false, bossDead:false, bossEye:null, catHit:null,
    catFlash:{}, flashing:false, prefs:{sound:false,reduced:reducedMotion(),flash:true,remindEnd:true},
    lesson:createLessonState(), touchInput:!!window.matchMedia?.('(pointer: coarse)').matches,
    rulesPage:1, inspectKey:null, transitionOpen:false, confirmEnd:false, lastReturn:null,
    config,
  };
  function clearAuto(): void { if (autoTimer !== null) window.clearTimeout(autoTimer); autoTimer = null; }
  function clearLongPress(): void { if (longPressTimer !== null) window.clearTimeout(longPressTimer); longPressTimer = null; }
  function clearTransition(): void { if (transitionTimer !== null) window.clearTimeout(transitionTimer); transitionTimer = null; }
  function wakeSleep(): void { if (!pendingSleep) return; window.clearTimeout(pendingSleep.timer); const done=pendingSleep.resolve; pendingSleep=null; done(); }
  function sleep(ms: number, gen: number): Promise<void> {
    if (gen !== generation || fast === 0) return Promise.resolve();
    return new Promise(resolve => {
      const delay = model.prefs.reduced ? Math.min(ms,150) : ms * fast;
      const timer = window.setTimeout(() => {
        if (model.overlay) { pendingSleep={timer:-1,resolve}; return; }
        pendingSleep=null; resolve();
      },delay);
      pendingSleep={timer,resolve};
    });
  }
  function clearFx(): void {
    model.float=null; model.bossGhost=null; model.shaking=false; model.bossHit=false; model.bossCharge=false;
    model.bossHeavy=false; model.catHit=null; model.catFlash={}; model.flashing=false; model.bossEye=null;
  }
  function announce(text: string): void { const el=root.querySelector('#status-live'); if (el) el.textContent=text; }
  function clearEndReminder(): void {
    if (!model.confirmEnd) return;
    model.confirmEnd=false;
    if (captionTimer !== null) window.clearTimeout(captionTimer);
    captionTimer=null; model.caption='';
  }
  function caption(text: string): void {
    if (captionTimer !== null) window.clearTimeout(captionTimer);
    captionTimer=null;
    model.caption=text; model.captionKey++;
    if (model.scene==='battle' && !model.animating) {
      captionTimer=window.setTimeout(() => { captionTimer=null; model.caption=''; model.confirmEnd=false; redraw(); },3000);
    }
  }
  function float(target: 'boss'|CatId,text: string,sub: string,cls: string): void { model.float={target,text,sub,cls,key:++model.captionKey}; }
  function renderScene(): string {
    if (model.scene==='forecourt') return renderForecourt(model);
    if (model.scene==='transition') return renderTransition(model);
    if (model.scene==='result') return renderResult(model);
    return renderBattle(model);
  }
  function redraw(focusKey?: string): void {
    const active = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focus : undefined;
    const hand=root.querySelector<HTMLElement>('.hand-scroller');
    const handLeft=hand?.scrollLeft ?? 0;
    const log=root.querySelector<HTMLElement>('.log-scroll');
    const logFromBottom=log ? log.scrollHeight-log.clientHeight-log.scrollTop : 0;
    const scrollAreas = ['.forecourt', '.fc-fan', '.result-card', '.overlay .pbody'].map(selector => {
      const node = root.querySelector<HTMLElement>(selector);
      return { selector, left: node?.scrollLeft ?? 0, top: node?.scrollTop ?? 0 };
    });
    const cls=`app-root${model.prefs.reduced ? ' is-reduced' : ''}${model.prefs.flash ? '' : ' no-flash'}${model.shaking ? ' is-shake' : ''}${model.float ? ' has-float' : ''}${model.flashing ? ' is-flashing' : ''}`;
    root.innerHTML=`<div class="${cls}" data-scene="${model.scene}"><div class="scene-layer" id="scene-layer"${model.overlay ? ' inert' : ''}>${renderScene()}</div>${renderOverlay(model)}<div class="sr-only" id="status-live" aria-live="polite" aria-atomic="true"></div></div>`;
    const newHand=root.querySelector<HTMLElement>('.hand-scroller'); if (newHand) newHand.scrollLeft=handLeft;
    const newLog=root.querySelector<HTMLElement>('.log-scroll'); if (newLog) newLog.scrollTop=newLog.scrollHeight-newLog.clientHeight-(logFromBottom>20 ? logFromBottom : 0);
    for (const { selector, left, top } of scrollAreas) {
      const node = root.querySelector<HTMLElement>(selector);
      if (node) { node.scrollLeft = left; node.scrollTop = top; }
    }
    if (model.scene==='battle') { positionAimLines(root); positionTutorial(root); }
    const key=focusKey ?? active;
    const target=key ? [...root.querySelectorAll<HTMLElement>('[data-focus]')].find(el => el.dataset.focus===key && !el.closest('[inert]') && !el.hasAttribute('disabled')) : null;
    const fallback = model.overlay ? '.overlay [data-focus="overlay-close"]'
      : model.scene === 'battle' && key ? '.battle-pause' : null;
    (target ?? (fallback ? root.querySelector<HTMLElement>(fallback) : null))?.focus({preventScroll:true});
  }
  function canAutoEnd(): boolean {
    // 无可出的牌时自动结束；不被轻提示卡住，手动选牌或拖拽滚动期间不抢操作。
    return model.scene === 'battle' && !model.animating && !model.selected && !model.overlay && !pointer?.scroller
      && noPlayableCards(model.game, config);
  }
  function scheduleAuto(gen: number): void {
    clearAuto();
    if (!canAutoEnd()) return;
    autoTimer=window.setTimeout(() => {
      autoTimer=null;
      if (gen===generation && canAutoEnd()) finishTurn();
    },AUTO_END_MS);
  }
  function resetTransient(): void {
    clearAuto(); clearTransition(); clearLongPress(); wakeSleep();
    if (captionTimer !== null) window.clearTimeout(captionTimer); captionTimer=null;
    model.selected=null; model.targetCat=null; model.overlay=null; model.animating=false; model.busyLabel='';
    model.caption=''; model.endBanner=null; model.lastBossHit=null; model.bossDead=false; model.confirmEnd=false;
    model.lesson.active=null; model.lesson.queue=[]; model.lesson.guidedStep=null;
    lastCardClick=null; pointer=null; ignoredClick=null; overlayPress=null; focusBeforeOverlay=null; lastEndAt=-Infinity;
    clearFx(); fast=1;
  }
  function goForecourt(): void { generation++; resetTransient(); model.scene='forecourt'; redraw('start'); }
  function beginTransition(): void {
    generation++; resetTransient();
    const gen=generation;
    model.game=createInitialState(DEFAULT_SEED,gen,config); model.display=structuredClone(model.game);
    model.scene='transition'; model.animating=true; model.transitionOpen=false; redraw('scene-transition');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (gen===generation && model.scene==='transition') { model.transitionOpen=true; redraw('scene-transition'); } }));
    transitionTimer=window.setTimeout(() => { transitionTimer=null; enterBattle(gen); },model.prefs.reduced ? 0 : 1200);
  }
  function enterBattle(gen: number): void {
    if (gen!==generation) return;
    clearTransition(); model.scene='battle'; model.animating=false; model.display=structuredClone(model.game);
    // 题面 §2.2 不做完整新手引导：不自动弹强制翻页指引，规则可随时从顶栏“详情”查看。
    redraw('main'); announce('战斗开始。顶栏是关卡和功能，鼠王血量在战场上沿。');
  }
  function enterResult(gen: number): void {
    if (gen!==generation) return;
    clearAuto(); model.scene='result'; model.animating=false; model.busyLabel=''; model.overlay=null;
    model.display=structuredClone(model.game); model.endBanner=null; model.selected=null; model.targetCat=null;
    model.lesson.active=null; model.lesson.queue=[]; clearFx(); model.caption='';
    let name='—',count=0;
    for (const def of config.cards) { const n=model.game.stats.playedByName[def.id] ?? 0; if(n>count) {name=def.name;count=n;} }
    model.lastReturn={result:model.game.result ?? 'DEFEAT_TIMEOUT',turn:model.game.endedOnTurn ?? model.game.turn,topCard:name,topCount:count};
    // 结算页出现即可操作；不再让玩家看到按钮却要等一段时间才能点击。
    redraw('result-again'); playSfx(model.game.result==='VICTORY' ? 'win':'lose');
  }
  function finishAnimation(gen: number): void {
    if (gen!==generation) return;
    clearFx(); model.animating=false; model.busyLabel=''; model.display=structuredClone(model.game); model.caption=''; fast=1;
    if (model.game.result !== null) {
      model.endBanner=model.game.result; redraw();
      // 终局转场也走可暂停等待点，菜单打开时不能被定时切走。
      void(async()=>{ await sleep(model.prefs.reduced ? 150 : 650,gen); if(gen===generation)enterResult(gen); })();
      return;
    }
    showNextLesson(model.lesson);
    syncGuidedWalkthrough(model.lesson, noPlayableCards(model.game, config));
    redraw('main'); scheduleAuto(gen);
  }
  function consumePlay(result: CommandResult, cardId: string): void {
    if(!result.ok) { caption(result.error.message); redraw(); announce(result.error.message); return; }
    const gen=generation, before=structuredClone(model.display), after=result.state;
    const def=getCardDef(cardId,config)!;
    clearEndReminder();
    model.game=after; clearAuto(); clearFx(); model.selected=null; model.targetCat=null;
    model.animating=true; model.busyLabel='出牌中'; fast=1;
    if (model.lesson.active === 'basics') model.lesson.active = null;
    queueLessons(model.lesson,lessonsForEvents(result.events));
    model.display.hand=model.display.hand.filter(id=>id!==cardId); model.display.energy=after.energy;
    redraw('main');
    void(async()=>{
      await sleep(90,gen); if(gen!==generation)return;
      for(const ev of result.events) {
        if(ev.type==='BOSS_DAMAGED') {
          const dealt=ev.hpBefore-ev.hpAfter, combo=ev.breakdown.comboBonus>0;
          float('boss',COPY.floatDamage(dealt),combo?'连击 +5':ev.breakdown.blackBonus>0?'黑猫 +3':'',combo?'combo':'fire');
          model.bossGhost=before.boss.hp/before.boss.maxHp*100; model.lastBossHit={amount:dealt,key:model.captionKey};
          model.bossHit=true; model.shaking=combo || def.id==='miao_descend'; model.flashing=model.shaking&&model.prefs.flash;
          caption(COPY.capPlayDamage(def.name,dealt,combo?'连击 +5':'')); playSfx('damage'); if(combo)playSfx('combo');
        } else if(ev.type==='SHIELD_GAINED') {
          float(ev.targetCatId,`+${ev.gained}`,'护盾','shield'); model.catFlash={[ev.targetCatId]:`护盾 +${ev.gained}`};
          caption(COPY.capPlayShield(ev.targetCatId,ev.before,ev.after)); playSfx('shield');
        } else if(ev.type==='HEALED') {
          float(ev.targetCatId,`+${ev.actual}`,'血量','heal'); model.catFlash={[ev.targetCatId]:`血量 +${ev.actual}`};
          caption(COPY.capPlayHeal(ev.targetCatId,ev.before,ev.after)); playSfx('heal');
        }
      }
      model.display=structuredClone(after); redraw(); announce(model.caption);
      await sleep(def.id==='miao_descend'?950:620,gen); finishAnimation(gen);
    })();
  }
  function playSelected(): void {
    if(model.animating || model.overlay || !model.selected)return;
    const id=model.selected;
    const result=playCard(model.game,{type:'PLAY_CARD',cardId:id,...(model.targetCat?{targetCatId:model.targetCat}:{})},config);
    if (result.ok) guidedAction(model.lesson, 'play');
    consumePlay(result,id);
  }
  function finishTurn(): void {
    if(model.animating || model.game.result !== null || model.overlay)return;
    clearEndReminder();
    const before=model.game, result=endTurn(before,config);
    if(!result.ok) {caption(result.error.message);redraw();return;}
    guidedAction(model.lesson, 'end');
    const gen=generation,after=result.state;
    model.game=after; model.display=structuredClone(before); clearAuto(); clearFx();
    model.selected=null;model.targetCat=null;model.animating=true;model.busyLabel='鼠王行动中';fast=1;
    queueLessons(model.lesson,lessonsForEvents(result.events)); redraw('main');
    void(async()=>{
      for(const st of endTurnStages(result.events)) {
        if(gen!==generation)return;
        const ev=st.event;
        if(ev.type==='BURN_TICK') {
          float('boss',COPY.floatDamage(ev.damage),'燃烧','fire');model.bossGhost=ev.hpBefore/model.display.boss.maxHp*100;
          caption(COPY.capBurn);model.display.boss.hp=ev.hpAfter;model.display.boss.burningTicks=ev.ticksAfter;playSfx('damage');
        } else if(ev.type==='CAT_DAMAGED') {
          const heavy=before.intent.turnType==='heavy';
          float(ev.targetCatId,COPY.floatDamage(ev.hpLoss),ev.shieldAbsorbed?`护盾挡 ${ev.shieldAbsorbed}`:'','cat-dmg');
          model.catHit=ev.targetCatId;model.bossHeavy=heavy;model.shaking=heavy;
          model.display.cats[ev.targetCatId].hp=ev.hpAfter;model.display.cats[ev.targetCatId].shield=ev.shieldAfter;model.display.cats[ev.targetCatId].alive=!ev.downed;
          caption(ev.downed?COPY.capDown(ev.targetCatId):COPY.capNormalShield(ev.targetCatId,ev.shieldAbsorbed,ev.hpLoss));playSfx(heavy?'heavy':'damage');
        } else if(ev.type==='BOSS_ACTED' && ev.turnType==='charge') {
          model.bossCharge=true;model.display.boss.charged=true;caption(COPY.capCharge);playSfx('charge');
        } else if(ev.type==='CAT_DOWNED') {playSfx('down');}
        else if(ev.type==='TURN_STARTED') {
          model.display=structuredClone(after);caption(COPY.capTurn(ev.turn,ev.energy));model.busyLabel='新回合';playSfx('turn');
        } else if(ev.type==='GAME_ENDED') {
          model.display=structuredClone(after);model.bossDead=ev.result==='VICTORY';
        }
        redraw();announce(model.caption);
        const hold = ev.type === 'CAT_DAMAGED' ? (before.intent.turnType === 'heavy' ? 760 : 520)
          : ev.type === 'BOSS_ACTED' && ev.turnType !== 'charge' ? 0 : st.ms;
        await sleep(hold,gen);if(gen!==generation)return;
        clearFx();
      }
      finishAnimation(gen);
    })();
  }
  function openOverlay(ov: Overlay): void {
    clearAuto(); clearEndReminder(); focusBeforeOverlay=document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focus ?? null:null;
    model.overlay=ov; redraw('overlay-close');
  }
  function closeOverlay(): void {
    model.overlay=null;redraw(focusBeforeOverlay??'main');focusBeforeOverlay=null;
    if(pendingSleep?.timer===-1)wakeSleep();
    if(!model.animating)scheduleAuto(generation);
  }
  function inspectCard(cardId: string): void {
    const def=getCardDef(cardId,config);if(!def)return;
    model.inspectKey=`card:${def.id}`;openOverlay('inspect');
  }
  function selectCard(cardId: string): void {
    if(model.animating)return;
    const def=getCardDef(cardId,config);if(!def || !model.game.hand.includes(cardId))return;
    guidedAction(model.lesson, 'select');
    clearEndReminder(); model.selected=cardId;
    const ip=previewIntent(model.game,config);
    model.targetCat=def.category==='shield' ? (ip.targetCatId && model.game.cats[ip.targetCatId].alive ? ip.targetCatId:chooseHealTarget(model.game,config)) : def.category==='heal'?chooseHealTarget(model.game,config):null;
    clearAuto();model.caption='';playSfx('select');redraw(`card-${cardId}`);
    revealSelectedCard();
  }
  function revealSelectedCard(): void {
    const card=root.querySelector<HTMLElement>('.hand-card.is-selected'), scroller=root.querySelector<HTMLElement>('.hand-scroller');
    if (!card || !scroller) return;
    const r=card.getBoundingClientRect(), s=scroller.getBoundingClientRect();
    if (r.left<s.left+5 || r.right>s.right-5) scroller.scrollLeft+=(r.left+r.width/2)-(s.left+s.width/2);
  }
  function cancelSelection(): void {
    clearEndReminder(); model.selected=null; model.targetCat=null; lastCardClick=null;
    guidedAction(model.lesson,'cancel');
    syncGuidedWalkthrough(model.lesson,noPlayableCards(model.game,config));
    redraw('main'); scheduleAuto(generation);
  }
  function chooseCat(id: CatId): void {
    if(model.animating)return;
    const def=model.selected?getCardDef(model.selected,config):null;
    if(def?.category==='shield'||def?.category==='heal') {
      if(!model.game.cats[id].alive){caption(COPY.catDownCannotTarget);redraw();return;}
      clearEndReminder(); model.targetCat=id;playSfx('select');redraw(`cat-${id}`);
    }else{model.inspectKey=`cat:${id}`;openOverlay('inspect');}
  }
  function handle(action: string,el: HTMLElement): void {
    switch(action){
      case 'start':beginTransition();break;
      case 'skip-transition':if(model.scene==='transition')enterBattle(generation);break;
      case 'guide-next':advanceGuidedWalkthrough(model.lesson);syncGuidedWalkthrough(model.lesson,noPlayableCards(model.game,config));redraw('guide-next');scheduleAuto(generation);break;
      case 'guide-skip':skipGuidedWalkthrough(model.lesson);redraw('main');scheduleAuto(generation);break;
      case 'lesson-dismiss':dismissLesson(model.lesson);syncGuidedWalkthrough(model.lesson,noPlayableCards(model.game,config));redraw('main');scheduleAuto(generation);break;
      case 'lesson-skip':dismissLesson(model.lesson,true);redraw('main');scheduleAuto(generation);break;
      case 'open-rules':model.rulesPage=1;openOverlay('rules');break;
      case 'open-set':openOverlay('set');break;
      case 'open-log':if(model.lesson.active==='log'){dismissLesson(model.lesson);syncGuidedWalkthrough(model.lesson,noPlayableCards(model.game,config));}openOverlay('log');break;
      case 'open-pile':model.inspectKey=null;openOverlay('pile');break;
      case 'open-exit':openOverlay('exit');break;
      case 'close-overlay':closeOverlay();break;
      case 'rules-next':model.rulesPage=Math.min(6,model.rulesPage+1);redraw('rules-next');break;
      case 'rules-prev':model.rulesPage=Math.max(1,model.rulesPage-1);redraw('rules-prev');break;
      case 'toggle-sound':model.prefs.sound=!model.prefs.sound;setSoundEnabled(model.prefs.sound);if(model.prefs.sound)playSfx('select');redraw();break;
      case 'toggle-reduced':userChangedMotion=true;model.prefs.reduced=!model.prefs.reduced;redraw();break;
      case 'toggle-flash':model.prefs.flash=!model.prefs.flash;redraw();break;
      case 'toggle-remind':model.prefs.remindEnd=!model.prefs.remindEnd;redraw();break;
      case 'card':selectCard(el.dataset.card!);break;
      case 'cat':chooseCat(el.dataset.cat as CatId);break;
      case 'cancel':cancelSelection();break;
      case 'play':playSelected();break;
      case 'end': {
        if (!model.confirmEnd && performance.now()-lastEndAt <= 250) break;
        lastEndAt=performance.now();
        if (model.prefs.remindEnd && !noPlayableCards(model.game,config) && !model.confirmEnd) {
          model.confirmEnd=true;
          caption(model.game.energy === 0 ? '能量已用完。要结束回合，请再点一次“确认结束”。' : '这回合还有牌可出。要结束回合，请再点一次“确认结束”。');
          redraw('main'); announce(model.caption);
        } else finishTurn();
        break;
      }
      case 'inspect':model.inspectKey=el.dataset.key??el.dataset.inspect??null;openOverlay('inspect');break;
      case 'exit-forecourt':goForecourt();break;
      case 'exit-restart':case 'result-again':beginTransition();break;
      case 'result-forecourt':goForecourt();break;
    }
  }
  function onClick(event: MouseEvent): void {
    const target=event.target as Element;
    // 只挡拖动或长按松手产生的点击。下一次按下就是新手势。
    if (ignoredClick && event.detail !== 0 && performance.now() <= ignoredClick.until) {
      const id = (event as PointerEvent).pointerId;
      if (id === undefined || id === ignoredClick.pointerId) { ignoredClick=null; event.preventDefault(); return; }
    }
    if (ignoredClick && performance.now() > ignoredClick.until) ignoredClick=null;
    if(model.overlay){
      if(target.closest('.overlay')&&!target.closest('[data-overlay-panel]')){
        const ok=overlayPress&&overlayPress.ov===model.overlay&&Math.hypot(event.clientX-overlayPress.x,event.clientY-overlayPress.y)<=8;
        overlayPress=null;if(ok)closeOverlay();event.preventDefault();return;
      }
    }
    const el=target.closest<HTMLElement>('[data-action]')??target.closest<HTMLElement>('[data-inspect]');
    const step=model.lesson.guidedStep;
    const guideTarget=target.closest<HTMLElement>('[data-guide-target]');
    const advanceTarget=!model.overlay&&!model.animating&&step!==null&&step<6&&GUIDED_STEPS[step]?.target===guideTarget?.dataset.guideTarget;
    if(advanceTarget && (!el || !['card','guide-next','guide-skip'].includes(el.dataset.action??''))) advanceGuidedWalkthrough(model.lesson);
    if(!el||!root.contains(el)||el.hasAttribute('disabled')||el.closest('[inert]')){
      if(advanceTarget){redraw('guide-next');scheduleAuto(generation);}return;
    }
    const action=el.dataset.action??'inspect';
    if(model.animating&&model.scene==='battle'&&!model.overlay&&!action.startsWith('open-')){
      if(event.detail<=1){fast=fast===1?.3:0;wakeSleep();}return;
    }
    event.preventDefault();
    if(action==='card'){
      const id=el.dataset.card!,now=performance.now(),touch=(event as PointerEvent).pointerType==='touch'||(event as PointerEvent).pointerType==='pen'||model.touchInput;
      const double=!!lastCardClick&&lastCardClick.id===id&&now-lastCardClick.at<430;
      if(model.selected===id&&(touch||double||event.detail===0)){
        const pv=previewCard(model.game,id,model.targetCat??undefined,config);
        if(pv.legal){lastCardClick=null;playSelected();return;}
      }
      lastCardClick={id,at:now};selectCard(id);return;
    }
    // 非手牌动作中断双击候选；换猫、开战报后再次点牌不能误认为双击。
    lastCardClick=null;
    handle(action,el);
  }
  function onPointerDown(event: PointerEvent): void {
    if(event.button!==0||!event.isPrimary)return;
    clearLongPress(); ignoredClick=null;
    const target=event.target as Element;
    model.touchInput=event.pointerType==='touch'||event.pointerType==='pen';
    overlayPress=model.overlay&&target.classList.contains('overlay')?{x:event.clientX,y:event.clientY,ov:model.overlay}:null;
    const scroller=target.closest<HTMLElement>('.hand-scroller,.fc-fan');
    const log=target.closest<HTMLElement>('.log-scroll');
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,scrollX:scroller?.scrollLeft??0,scrollY:log?.scrollTop??0,scroller,log,type:event.pointerType,moved:false,held:false};
    if(scroller?.classList.contains('hand-scroller')) clearAuto();
    const card=target.closest<HTMLElement>('.hand-card')?.dataset.card??null;
    if(card&&model.touchInput&&!model.overlay&&!model.animating){
      longPressTimer=window.setTimeout(()=>{
        longPressTimer=null;if(!pointer||pointer.id!==event.pointerId||pointer.moved || model.overlay || model.animating)return;
        pointer.held=true; lastCardClick=null; inspectCard(card);
      },480);
    }
  }
  function onPointerMove(event: PointerEvent): void {
    if(!pointer || event.pointerId!==pointer.id)return;
    if (pointer.type==='mouse' && !(event.buttons & 1)) { onPointerCancel(); return; }
    const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
    if(Math.hypot(dx,dy)>9){pointer.moved=true;clearLongPress();}
    if(pointer.type==='mouse'&&pointer.scroller&&pointer.moved){pointer.scroller.scrollLeft=pointer.scrollX-dx;event.preventDefault();}
    if(pointer.type==='mouse'&&pointer.log&&pointer.moved){pointer.log.scrollTop=pointer.scrollY-dy;event.preventDefault();}
  }
  function onPointerUp(event: PointerEvent): void {
    if(!pointer || event.pointerId!==pointer.id)return;
    clearLongPress();
    const ended=pointer; pointer=null;
    if(ended.moved || ended.held){ignoredClick={pointerId:ended.id,until:performance.now()+500};lastCardClick=null;}
    if(ended.scroller?.classList.contains('hand-scroller')) scheduleAuto(generation);
  }
  function onPointerCancel(event?: Event): void {
    if (event?.type === 'pointercancel' && pointer && (event as PointerEvent).pointerId !== pointer.id) return;
    const wasHand=pointer?.scroller?.classList.contains('hand-scroller');
    clearLongPress();pointer=null;overlayPress=null;
    if(wasHand) scheduleAuto(generation);
  }
  function onContextMenu(event: MouseEvent): void {
    const pt=(event as PointerEvent).pointerType;
    if(pt==='touch'||pt==='pen'){event.preventDefault();return;}
    if(model.overlay){
      const selection=window.getSelection?.();if(selection&&!selection.isCollapsed)return;
      event.preventDefault();closeOverlay();return;
    }
    const card=(event.target as Element).closest<HTMLElement>('.hand-card');
    if(card){event.preventDefault();clearLongPress();lastCardClick=null;inspectCard(card.dataset.card!);}
  }
  function onKeyDown(event: KeyboardEvent): void {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); return; }
    if(event.key==='Escape'){
      event.preventDefault();if(model.overlay)closeOverlay();
      else if(model.confirmEnd){ clearEndReminder(); redraw('main'); }
      else if(model.selected)cancelSelection();
      else if(model.lesson.guidedStep!==null){skipGuidedWalkthrough(model.lesson);redraw('main');scheduleAuto(generation);}
      else if(model.lesson.active){dismissLesson(model.lesson);syncGuidedWalkthrough(model.lesson,noPlayableCards(model.game,config));redraw('main');scheduleAuto(generation);}
      else if(model.scene==='transition')enterBattle(generation);return;
    }
    if(model.overlay==='rules'&&(event.key==='ArrowRight'||event.key==='ArrowLeft')){event.preventDefault();model.rulesPage=Math.max(1,Math.min(6,model.rulesPage+(event.key==='ArrowRight'?1:-1)));redraw();return;}
    if(model.overlay&&event.key==='Tab'){
      const buttons=[...root.querySelectorAll<HTMLElement>('.overlay button:not([disabled]),.overlay [tabindex="0"]')].filter(el=>el.getClientRects().length>0);
      const first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}return;
    }
    const el=(event.target as Element).closest<HTMLElement>('.battle-log');
    if(el&&(event.key==='Enter'||event.key===' ')){event.preventDefault();handle('open-log',el);}
  }
  function updateGeometry(): void {
    // CSS 直接重排。尺寸变化只校准脚环连线、指引框和选中牌的可见位置，不替换节点。
    if(model.scene!=='battle') return;
    positionAimLines(root); positionTutorial(root); revealSelectedCard();
  }
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(updateGeometry):null;
  observer?.observe(root);
  function onMotionChange(): void {if(!userChangedMotion){model.prefs.reduced=reducedMotion();redraw();}}
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');motion?.addEventListener?.('change',onMotionChange);
  root.addEventListener('click',onClick);root.addEventListener('keydown',onKeyDown);root.addEventListener('contextmenu',onContextMenu);
  root.addEventListener('pointerdown',onPointerDown);root.addEventListener('pointermove',onPointerMove);root.addEventListener('pointerup',onPointerUp);root.addEventListener('pointercancel',onPointerCancel);
  if (!observer) window.addEventListener('resize',updateGeometry);
  window.addEventListener('pointerup',onPointerUp); window.addEventListener('blur',onPointerCancel);
  // 旧的结算排版预览仅保留在开发包；正式入口从真实对局进入结算。
  if(import.meta.env.DEV && new URLSearchParams(location.search).get('preview')==='wipe'){
    let wipe=createInitialState(DEFAULT_SEED,1,config);
    for(const id of ['white','black','orange'] as CatId[]){let guard=0;while(wipe.cats[id].alive&&guard++<20){const r=applyBossAttackToCat(wipe,id,45,config);if(!r.ok)break;wipe=r.state;}}
    model.game=wipe;model.display=structuredClone(wipe);model.scene='result';
  }
  redraw('start');
  if(import.meta.env.DEV){Object.defineProperty(window,'__CAT_SNAPSHOT__',{configurable:true,value:()=>structuredClone({
    scene:model.scene,overlay:model.overlay,animating:model.animating,selected:model.selected,targetCat:model.targetCat,
    lesson:model.lesson,layout:getComputedStyle(root.querySelector('.app-root') ?? root).getPropertyValue('--game-layout').trim(),
    touchInput:model.touchInput,turn:model.game.turn,phase:model.game.phase,
    generation:model.game.generation,seed:model.game.seed,boss:model.game.boss,cats:model.game.cats,energy:model.game.energy,
    hand:model.game.hand,deck:model.game.deck,discard:model.game.discard,stats:model.game.stats,result:model.game.result,intent:model.game.intent,
    logLength:model.game.log.length,display:{turn:model.display.turn,energy:model.display.energy,bossHp:model.display.boss.hp,hand:model.display.hand},
  })});}
  return()=>{
    generation++;resetTransient();observer?.disconnect();
    root.removeEventListener('click',onClick);root.removeEventListener('keydown',onKeyDown);root.removeEventListener('contextmenu',onContextMenu);
    root.removeEventListener('pointerdown',onPointerDown);root.removeEventListener('pointermove',onPointerMove);root.removeEventListener('pointerup',onPointerUp);root.removeEventListener('pointercancel',onPointerCancel);
    if (!observer) window.removeEventListener('resize',updateGeometry);
    window.removeEventListener('pointerup',onPointerUp); window.removeEventListener('blur',onPointerCancel);
    motion?.removeEventListener?.('change',onMotionChange);root.replaceChildren();
  };
}
