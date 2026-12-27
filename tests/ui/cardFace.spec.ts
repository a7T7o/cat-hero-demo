import { describe, expect, it } from 'vitest';
import { calculateDamage, createInitialState, getCardDef, playCard, previewCard } from '../../src/domain';
import { damageInput } from '../../src/domain/queries';
import { EFFECTIVE_CONFIG as CFG } from '../../src/data/tuning';
import { cardFaceValue } from '../../src/ui/present/views';
import { renderBattle } from '../../src/ui/scenes/Battle';
import { renderForecourt } from '../../src/ui/scenes/Forecourt';
import { renderOverlay } from '../../src/ui/overlays/Overlays';
import { createLessonState } from '../../src/ui/lesson';
import type { AppModel } from '../../src/ui/types';
import type { EngineConfig, GameState } from '../../src/domain';
const fresh=()=>createInitialState(20261221,1,CFG);
function model(game:GameState):AppModel {
  return { scene:'battle',overlay:null,game,display:game,config:CFG,selected:null,targetCat:null,animating:false,busyLabel:'',feedback:'',caption:'',captionKey:0,float:null,lastBossHit:null,bossGhost:null,endBanner:null,shaking:false,bossHit:false,bossCharge:false,bossHeavy:false,bossDead:false,bossEye:null,catHit:null,catFlash:{},flashing:false,prefs:{sound:false,reduced:false,flash:false,remindEnd:true},lesson:createLessonState(),touchInput:false,rulesPage:1,inspectKey:null,transitionOpen:false,confirmEnd:false,lastReturn:null };
}
const face=(s:GameState,id:string,config:EngineConfig=CFG)=>cardFaceValue(s,getCardDef(id,config)!,config);

describe('实时牌面：不修改状态，不因费用不足隐去预计效果',()=>{
  it('严格半血：145无加成、144有加成；黑猫倒下后失效',()=>{
    const s=fresh();s.boss.hp=145;expect(face(s,'claw_1').value).toBe(12);
    s.boss.hp=144;expect(face(s,'claw_1')).toMatchObject({value:15,min:14,max:16});
    s.cats.black.alive=false;s.cats.black.hp=0;expect(face(s,'claw_1').value).toBe(12);
  });
  it('本回合第三张伤害牌起+5；下一回合计数复位后不带入',()=>{
    const s=fresh();s.boss.hp=144;
    for (const [count,value] of [[0,15],[1,15],[2,20],[3,20],[0,15]]) {s.comboCount=count!;expect(face(s,'claw_1').value).toBe(value);}
  });
  it('喵神未燃45、燃烧60、半血+黑猫+连击为68，与真实规则计算同源',()=>{
    const s=fresh();expect(face(s,'miao_descend_1').value).toBe(45);
    s.boss.burningTicks=2;expect(face(s,'miao_descend_1').value).toBe(60);
    s.boss.hp=114;s.comboCount=2;
    const f=face(s,'miao_descend_1'),def=getCardDef('miao_descend_1',CFG)!;
    expect(f).toMatchObject({value:68,min:65,max:71});
    if(def.category!=='damage')throw Error('fixture');
    expect(f.value).toBe(calculateDamage(damageInput(s,def,100),CFG).total);
  });
  it('0能量的不可出牌仍显示当前数值，预览不伪造资源或消耗随机数',()=>{
    const s=fresh();s.energy=0;s.boss.hp=114;s.comboCount=2;const before=structuredClone(s);
    expect(previewCard(s,'claw_3',undefined,CFG).legal).toBe(false);
    expect(face(s,'claw_3').main).toBe('攻击 20');
    expect(renderBattle(model(s))).toContain('攻击 20');
    expect(s).toEqual(before);
  });
  it('满血/满盾不把牌面写成0：实际收益在选中目标后显示',()=>{
    const s=fresh();s.hand=['healing_purr_1','tail_guard_1'];s.cats.orange.shield=30;
    expect(face(s,'healing_purr_1').main).toBe('血量 +12');
    expect(face(s,'tail_guard_1').main).toBe('护盾 12');
    expect(previewCard(s,'healing_purr_1','orange',CFG)).toMatchObject({legal:true,kind:'heal',actual:0,overflow:12});
    expect(previewCard(s,'tail_guard_1','orange',CFG)).toMatchObject({legal:true,kind:'shield',gained:0,overflow:12});
    const m=model(s);m.selected='healing_purr_1';m.targetCat='orange';expect(renderBattle(m)).toContain('橘猫 实际 +0 血量');
    s.cats.white.alive=false;s.cats.white.hp=0;expect(face(s,'healing_purr_1').main).toBe('血量 +10');
  });
  it('合法爪击、火爪与喵神的实际随机伤害落入出牌前牌面范围',()=>{
    for(const id of ['claw_1','fire_claw_1','miao_descend_1']){
      const s=fresh();s.hand=[id];s.boss.hp=114;s.boss.burningTicks=2;s.comboCount=2;
      const f=face(s,id),r=playCard(s,{type:'PLAY_CARD',cardId:id},CFG);
      expect(r.ok).toBe(true);const hit=r.events.find(e=>e.type==='BOSS_DAMAGED');
      if(hit?.type!=='BOSS_DAMAGED')throw Error('missing hit');
      expect(hit.breakdown.total).toBeGreaterThanOrEqual(f.min);expect(hit.breakdown.total).toBeLessThanOrEqual(f.max);
    }
  });
  it('详情兼容牌型与实例入口；两种入口都能显示全文，不能靠改测试键掩盖空弹窗',()=>{
    const m=model(fresh());m.overlay='inspect';
    for(const id of ['claw','fire_claw','tail_guard','water_veil','healing_purr','miao_descend','wind_blade']){
      m.inspectKey=`card:${id}`;const byType=renderOverlay(m);
      m.inspectKey=`card:${id}_1`;expect(renderOverlay(m)).toBe(byType);
      expect(byType).toContain('当前预览：');expect(byType).toContain('class="more"');
    }
  });
  it('战斗牌与详情数值一致；备战不带上一局黑白猫阵亡和残血状态',()=>{
    const s=fresh();s.hand=['claw_1'];s.boss.hp=144;s.comboCount=2;
    const m=model(s);m.overlay='inspect';m.inspectKey='card:claw';
    expect(renderBattle(m)).toContain('攻击 20');expect(renderOverlay(m)).toContain('当前预览：攻击 20');
    s.cats.white.alive=false;s.cats.black.alive=false;m.scene='forecourt';
    const html=renderForecourt(m);expect(html).toContain('fc-card-main">血量 +12');
    expect(html).toContain('fc-card-main">攻击 12');expect(html).not.toContain('物理 ×1.0');
    expect(renderOverlay(m)).toContain('当前预览：攻击 12');
    m.inspectKey='card:healing_purr';expect(renderOverlay(m)).toContain('当前预览：血量 +12');
  });
  it('调参后白猫加成与盾值都来自所传配置',()=>{
    const cfg=structuredClone(CFG);const heal=cfg.cards.find(c=>c.id==='healing_purr')!,shield=cfg.cards.find(c=>c.id==='tail_guard')!;
    Object.assign(heal,{healBase:11,whiteBonus:3});Object.assign(shield,{shieldBase:19});
    expect(face(fresh(),'healing_purr_1',cfg).value).toBe(14);expect(face(fresh(),'tail_guard_1',cfg).value).toBe(19);
  });
});
