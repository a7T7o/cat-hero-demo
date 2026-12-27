import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAT_IDS, createCardInstances, createInitialState, endTurn, getLegalActions, getCardDef,
  mulberry32Next, playCard, previewCard, previewIntent } from '../../src/domain';
import type { GameState } from '../../src/domain';
import { accepted, deepFreeze } from '../fixtures/state';
import { RUNTIME_BASELINE as CFG } from '../../src/data/runtime-baseline';

const EXPECTED_IDS=createCardInstances(CFG).sort();
function assertState(s:GameState) {
  expect([...s.deck,...s.hand,...s.discard,...(s.resolving ? [s.resolving] : [])].sort()).toEqual(EXPECTED_IDS);
  expect(s.turn).toBeGreaterThanOrEqual(1); expect(s.turn).toBeLessThanOrEqual(10);
  expect(s.energy).toBeGreaterThanOrEqual(0); expect(s.energy).toBeLessThanOrEqual(3);
  expect(s.boss.hp).toBeGreaterThanOrEqual(0);
  expect(s.boss.hp).toBeLessThanOrEqual(s.boss.maxHp);
  expect([0,1,2]).toContain(s.boss.burningTicks);
  expect(s.comboCount).toBeGreaterThanOrEqual(0);
  expect(s.hand.length).toBeLessThanOrEqual(8);
  expect(s.resolving).toBeNull();
  for (const id of CAT_IDS) {
    const cat=s.cats[id]; const max=id==='orange' ? 80 : 60;
    expect(cat.hp).toBeGreaterThanOrEqual(0); expect(cat.hp).toBeLessThanOrEqual(max);
    expect(cat.shield).toBeGreaterThanOrEqual(0); expect(cat.shield).toBeLessThanOrEqual(30);
    expect(cat.alive).toBe(cat.hp>0);
  }
  expect(s.stats.cardsPlayed).toBe(Object.values(s.stats.playedByName).reduce((a,b)=>a+b,0));
  expect(s.stats.damageDealtToBoss).toBe(260-s.boss.hp);
  expect(s.stats.damageTakenHp-s.stats.healingDone).toBe(200-CAT_IDS.reduce((sum,id)=>sum+s.cats[id].hp,0));
  expect(s.log.map(event=>event.seq)).toEqual(Array.from({length:s.log.length},(_,i)=>i+1));
  expect(s.nextSeq).toBe(s.log.length+1);
  expect(s.log.every(event=>event.generation===s.generation)).toBe(true);
  function finite(value:unknown):boolean {
    if (typeof value==='number') return Number.isFinite(value);
    if (value && typeof value==='object') return Object.values(value).every(finite);
    return value !== undefined;
  }
  expect(finite(s)).toBe(true);
}

describe('多路径不变量与静态卫生', () => {
  it('[INV-01/DECK-07] 固定20seed×三种确定性合法选择序列，每步守恒且≤200步终局', () => {
    for (let seed=10101;seed<=10120;seed++) for (let mode=0;mode<3;mode++) {
      let s=createInitialState(seed,1,CFG); let selectionSeed=(seed+mode)>>>0; let steps=0;
      assertState(s);
      while (!s.result && steps<200) {
        const before=structuredClone(s);
        deepFreeze(s);
        const actions=getLegalActions(s,CFG);
        const intent=previewIntent(s,CFG);
        for (const action of actions) previewCard(s,action.cardId,action.targetCatId,CFG);
        expect(s).toEqual(before);
        const next=mulberry32Next(selectionSeed); selectionSeed=next.state;
        let action=actions[Math.floor(next.u*actions.length)];
        if (mode===1) action=actions.find(a=>getCardDef(a.cardId,CFG)!.category==='damage');
        const result=accepted(!action || (mode===2 && next.u<0.3)
          ? endTurn(s,CFG) : playCard(s,{type:'PLAY_CARD',...action},CFG));
        expect(s).toEqual(before);
        if (!action || (mode===2 && next.u<0.3)) {
          const damage=result.events.find(event=>event.type==='CAT_DAMAGED');
          if (damage) {
            expect(damage.targetCatId).toBe(intent.targetCatId);
            expect(damage.hpLoss).toBe(intent.predictedHpLoss);
            expect(damage.shieldAbsorbed).toBe(intent.predictedShieldAbsorb);
          } else if (intent.burnWillDefeatBoss) expect(result.state.result).toBe('VICTORY');
        }
        s=result.state; steps++; assertState(s);
      }
      expect(s.result).not.toBeNull(); expect(steps).toBeLessThan(200);
      expect(s.phase).toBe('GAME_OVER');
      expect(s.endedOnTurn).toBe(s.turn);
    }
  }, 30000);
  it('[INV-02] 多seed非法命令与查询不改变state、RNG、事件序号', () => {
    for (let seed=20201;seed<=20220;seed++) {
      const s=deepFreeze(createInitialState(seed,1,CFG)); const before=structuredClone(s);
      const result=playCard(s,{type:'PLAY_CARD',cardId:'unrecognized_1'},CFG);
      expect(result).toMatchObject({ok:false,events:[],error:{code:'UNKNOWN_CARD'}});
      expect(result.state).toBe(s);
      previewCard(s,'unrecognized_1',undefined,CFG); previewIntent(s,CFG); getLegalActions(s,CFG);
      expect(s).toEqual(before);
    }
  });
  it('[INV-03] 规则无环境/时钟/系统随机依赖，不导入完整基线或UI', () => {
    const root=resolve(import.meta.dirname,'../../src/domain');
    const texts=readdirSync(root).filter(name=>name.endsWith('.ts')).map(name=>readFileSync(resolve(root,name),'utf8'));
    const source=texts.join('\n');
    expect(source).not.toMatch(/Math\.random|Date\.now|new Date|\bperformance\b|\bwindow\b|\bdocument\b|\blocalStorage\b|\bfetch\b/);
    expect(source).not.toMatch(/from\s+['"][^'"]*(?:\/ui\/|data\/baseline)['"]/);
    expect(source).not.toMatch(/:\s*any\b|as\s+any\b/);
    const tuning=readFileSync(resolve(root,'../data/tuning.ts'),'utf8');
    expect(tuning).not.toMatch(/from\s+['"][^'"]*\/baseline['"]/);
  });
});
