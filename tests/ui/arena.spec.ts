import { describe, expect, it } from 'vitest';
import { applyBossAttackToCat, createInitialState, endTurn, getCardDef, playCard, previewIntent } from '../../src/domain';
import type { EngineConfig, GameState } from '../../src/domain';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { EFFECTIVE_CONFIG as CFG } from '../../src/data/tuning';
import { noPlayableCards, renderBattle } from '../../src/ui/scenes/Battle';
import { renderOverlay } from '../../src/ui/overlays/Overlays';
import { COPY } from '../../src/data/presentation/copy';
import { buildBattleView, battleFeed } from '../../src/ui/present/views';
import { createLessonState, lessonsForEvents } from '../../src/ui/lesson';
import { rulesPages } from '../../src/data/presentation/rulesCards';
import type { AppModel } from '../../src/ui/types';
const fresh=()=>createInitialState(20261221,1,CFG);
const accept=(r:{ok:boolean;state:GameState})=>{if(!r.ok)throw Error('rejected');return r.state;};
function model(state:GameState,config:EngineConfig=CFG):AppModel {return {scene:'battle',overlay:null,game:state,display:state,config,selected:null,targetCat:null,animating:false,busyLabel:'',feedback:'',caption:'',captionKey:0,float:null,lastBossHit:null,bossGhost:null,endBanner:null,shaking:false,bossHit:false,bossCharge:false,bossHeavy:false,bossDead:false,bossEye:null,catHit:null,catFlash:{},flashing:false,prefs:{sound:false,reduced:false,flash:false,remindEnd:true},lesson:createLessonState(),touchInput:false,rulesPage:1,inspectKey:null,transitionOpen:false,confirmEnd:false,lastReturn:null};}

describe('原题基线：血量预告使用真实伤害查询，尚未受击不扣血',()=>{
  const freshBaseline=()=>createInitialState(20261221,1,RUNTIME_BASELINE);
  it('橘猫预告80→62，18损失，渲染前后state不变',()=>{
    const s=freshBaseline(),snapshot=structuredClone(s),html=renderBattle(model(s,RUNTIME_BASELINE));
    expect(html).toContain('data-hp="80" data-after="62" data-loss="18"');
    expect(html).toContain('cat-hp-loss');expect(html).toContain('cat-foot');expect(s).toEqual(snapshot);
  });
  it('实际给盾后再预告，先减橘猫2再扣护盾12，只剩6损失',()=>{
    let s=freshBaseline();s=accept(playCard(s,{type:'PLAY_CARD',cardId:'tail_guard_2',targetCatId:'orange'},RUNTIME_BASELINE));
    const p=previewIntent(s,RUNTIME_BASELINE),html=renderBattle(model(s,RUNTIME_BASELINE));
    expect(p.predictedHpLoss).toBe(6);expect(html).toContain('data-after="74" data-loss="6"');
  });
  it('盾全挡时没有假红条；燃烧可先击败Boss时无受击预告',()=>{
    const s=freshBaseline();s.cats.orange.shield=30;
    expect(renderBattle(model(s,RUNTIME_BASELINE))).not.toContain('class="cat-hp-loss"');
    s.cats.orange.shield=0;s.boss.hp=3;s.boss.burningTicks=1;
    expect(previewIntent(s,RUNTIME_BASELINE).burnWillDefeatBoss).toBe(true);
    expect(renderBattle(model(s,RUNTIME_BASELINE))).not.toContain('class="cat-hp-loss"');
  });
  it('致死伤害的预计剩余为0，不出现负血量',()=>{
    const s=freshBaseline();s.cats.orange.hp=7;
    const html=renderBattle(model(s,RUNTIME_BASELINE));expect(html).toContain('data-hp="7" data-after="0" data-loss="7"');
  });
});

describe('生效配置：血量预告与能量行动',()=>{
  it('普攻68只预告橘猫80→14（减伤后66），铁尾12盾后预告80→26（掉54），与实际受击一致',()=>{
    const s=fresh(),before=structuredClone(s);
    expect(s.boss).toMatchObject({hp:290,maxHp:290});
    expect(s.intent.actualDamage).toBe(68);
    expect(renderBattle(model(s))).toContain('data-hp="80" data-after="14" data-loss="66"');
    expect(s).toEqual(before);
    const shielded=accept(playCard(s,{type:'PLAY_CARD',cardId:'tail_guard_2',targetCatId:'orange'},CFG));
    expect(shielded.cats.orange.shield).toBe(12);
    expect(previewIntent(shielded,CFG)).toMatchObject({orangeReduction:2,predictedShieldAbsorb:12,predictedHpLoss:54,hpAfter:26});
    expect(renderBattle(model(shielded))).toContain('data-hp="80" data-after="26" data-loss="54"');
    expect(accept(endTurn(shielded,CFG)).cats.orange.hp).toBe(26);
  });
  it('满盾30仍会因68普攻受36伤害；燃烧必杀时不再显示假受击',()=>{
    const s=fresh();s.cats.orange.shield=30;
    expect(renderBattle(model(s))).toContain('data-hp="80" data-after="44" data-loss="36"');
    s.boss.hp=3;s.boss.burningTicks=1;
    expect(previewIntent(s,CFG).burnWillDefeatBoss).toBe(true);
    expect(renderBattle(model(s))).not.toContain('class="cat-hp-loss"');
  });
  it('1费水幕花1能量；花光3能量后无牌可出，界面如实提示结束',()=>{
    let s=fresh();
    s=accept(playCard(s,{type:'PLAY_CARD',cardId:'fire_claw_1'},CFG));
    expect(s.energy).toBe(1);
    expect(noPlayableCards(s,CFG)).toBe(false);
    expect(buildBattleView(s,'water_veil_1',CFG).hand.find(card=>card.cardId==='water_veil_1')).toMatchObject({cost:1,playable:true});
    const m=model(s);m.selected='water_veil_1';m.targetCat='orange';
    const html=renderBattle(m);
    expect(html).toContain('data-card="water_veil_1"');
    expect(html).toContain('data-cost="1"');
    const playButton=html.match(/<button\b[^>]*data-action="play"[^>]*>/)?.[0];
    expect(playButton).toBeDefined();
    expect(playButton).not.toContain('disabled');
    s=accept(playCard(s,{type:'PLAY_CARD',cardId:'water_veil_1',targetCatId:'orange'},CFG));
    expect(s).toMatchObject({energy:0,turn:1,phase:'PLAYER_ACTION',result:null});
    expect(s.cats.orange.shield).toBe(10);
    expect(noPlayableCards(s,CFG)).toBe(true);
    let s2=fresh();
    s2=accept(playCard(s2,{type:'PLAY_CARD',cardId:'fire_claw_1'},CFG));
    s2=accept(playCard(s2,{type:'PLAY_CARD',cardId:'claw_3'},CFG));
    expect(s2.energy).toBe(0);
    expect(noPlayableCards(s2,CFG)).toBe(true);
    expect(buildBattleView(s2,'water_veil_1',CFG).hand.find(card=>card.cardId==='water_veil_1')).toMatchObject({cost:1,playable:false});
  });
});

describe('猫被动检视使用所传配置，不写死旧阈值',()=>{
  it.each([
    {name:'原题基线',config:RUNTIME_BASELINE,maxHp:260,threshold:130,base:10,total:12},
    {name:'当前生效',config:CFG,maxHp:290,threshold:145,base:10,total:12},
  ])('$name：黑猫半血阈值和白猫治疗说明均随配置进入真实检视弹层',({config,maxHp,threshold,base,total})=>{
    const s=createInitialState(20261221,1,config),m=model(s,config);
    const black=COPY.catPassiveFull('black',config),white=COPY.catPassiveFull('white',config);
    expect(black).toContain(`上限 ${maxHp} 时低于 ${threshold}`);
    expect(black).toContain('不含等于');
    expect(white).toContain(`从 +${base} 变成 +${total}`);
    m.overlay='inspect';m.inspectKey='cat:black';
    expect(renderOverlay(m)).toContain(black);
    m.inspectKey='cat:white';
    expect(renderOverlay(m)).toContain(white);
    expect(s.boss.maxHp).toBe(maxHp);
  });
});

describe('能量UI与事件教学跟随回合规则',()=>{
  it('猫阵亡当回合能量不变，下一回合仍固定重置为3点',()=>{
    const before=fresh(),down=accept(applyBossAttackToCat(before,'black',999,CFG));
    expect(down.energy).toBe(3);expect(buildBattleView(down,null,CFG).energyMax).toBe(3);
    const next=accept(endTurn(down,CFG));expect(next.energy).toBe(3);expect(buildBattleView(next,null,CFG).energyMax).toBe(3);
    expect(renderBattle(model(next))).toContain('能量 3/3，每回合固定重置为 3 点');
    const secondDown=accept(applyBossAttackToCat(next,'white',999,CFG));
    expect(secondDown.energy).toBe(3);expect(buildBattleView(secondDown,null,CFG).energyMax).toBe(3);
    const lastAlive=accept(endTurn(secondDown,CFG));
    expect(lastAlive.energy).toBe(3);expect(buildBattleView(lastAlive,null,CFG).energyMax).toBe(3);
    expect(renderBattle(model(lastAlive))).toContain('能量 3/3');
  });
  it('能量豆区分已用与可用：阵亡当回合保留已用格，下回合恢复3枚全亮、无缺位',()=>{
    const shielded=accept(playCard(fresh(),{type:'PLAY_CARD',cardId:'tail_guard_2',targetCatId:'orange'},CFG));
    const down=accept(applyBossAttackToCat(shielded,'black',999,CFG));
    const seeds=(s:GameState)=>[...renderBattle(model(s)).matchAll(/class="fireball is-(\w+)"/g)].map(m=>m[1]);
    expect(seeds(fresh())).toEqual(['lit','lit','lit']);
    expect(seeds(shielded)).toEqual(['lit','lit','spent']);
    expect(seeds(down)).toEqual(['lit','lit','spent']);
    expect(seeds(accept(endTurn(down,CFG)))).toEqual(['lit','lit','lit']);
  });
  it('能量花完且无牌可出时仍可选牌阅读，状态提示看完可放下或结束',()=>{
    let s=fresh();s.energy=1;s.hand=['water_veil_1','miao_descend_1','fire_claw_2'];
    s=accept(playCard(s,{type:'PLAY_CARD',cardId:'water_veil_1',targetCatId:'orange'},CFG));
    expect(s.energy).toBe(0);
    expect(noPlayableCards(s,CFG)).toBe(true);
    const m=model(s); m.selected='fire_claw_2'; m.targetCat='orange';
    const html=renderBattle(m);
    expect(html).toContain('看完可放下或结束');
    expect(html).not.toContain('即将结束回合');
    expect(html).toContain('能量不足');
  });
  it('确认结束只改结束按钮提示，不改出牌键或牌序',()=>{
    const m=model(fresh()); m.confirmEnd=true; m.selected='claw_3';
    const html=renderBattle(m);
    expect(html).toContain('is-confirming" data-action="end"');
    expect(html).toContain('确认结束<span>当前回合');
    expect(html).toContain('data-action="play"');
    expect([...html.matchAll(/data-card="([^"]+)"/g)].map(v=>v[1])).toEqual(m.game.hand);
  });
  it('牌堆弹层读与底栏相同的可见状态，不预告下一回合的抽牌',()=>{
    const visible=fresh();
    const m=model(accept(endTurn(visible,CFG))); m.display=visible; m.overlay='pile'; m.animating=true;
    expect(m.game.deck.length).toBe(5);
    expect(renderBattle(m)).toContain('牌库 <b>7</b>');
    expect(renderOverlay(m)).toContain('还剩 7 张，下一张在上');
    expect(renderOverlay(m)).not.toContain('不剧透');
  });
  it('首次火焰爪后的真实事件只触发一条轻量燃烧提示，不反复打断战斗',()=>{
    const result=playCard(fresh(),{type:'PLAY_CARD',cardId:'fire_claw_1'},CFG);
    expect(result.ok).toBe(true);expect(lessonsForEvents(result.events)).toEqual(['burn']);
  });
  it('缩略战报记录真实结果，所有公式细节留给全历史',()=>{
    const s=accept(playCard(fresh(),{type:'PLAY_CARD',cardId:'fire_claw_1'},CFG));
    const lines=battleFeed(s,CFG,99);expect(lines.length).toBeGreaterThan(0);
    expect(lines[0]!.text).toContain('火焰爪');expect(lines[0]!.text).not.toContain('元素 ×');
  });
});

describe('数值说明同源与固定操作区',()=>{
  it('检视层读取当前Boss、铁尾、水幕与治疗配置',()=>{
    const m=model(fresh());m.overlay='inspect';m.inspectKey='boss';
    const boss=renderOverlay(m);
    expect(boss).toContain('290 命');expect(boss).toContain('普攻 68');
    expect(boss).toContain('重击基础 30');expect(boss).toContain('蓄力后 45');
    m.inspectKey='card:tail_guard_1';
    expect(renderOverlay(m)).toContain('+12 护盾');
    m.inspectKey='card:water_veil_1';
    expect(renderOverlay(m)).toContain('1 火籽');expect(renderOverlay(m)).toContain('+10 护盾');
    m.inspectKey='card:healing_purr_1';
    expect(renderOverlay(m)).toContain('当前预览：血量 +12');
  });
  it('调参后的规则页跟配置，不硬写旧20/45',()=>{
    const cfg=structuredClone(CFG) as any;cfg.boss.cycle[0].damage=32;cfg.boss.cycle[2].baseDamage=42;cfg.boss.cycle[2].chargedDamage=63;cfg.boss.maxHp=245;
    const pages=rulesPages(cfg);expect(pages[0]!.lead).toContain('245');expect(pages[2]!.notes[0]).toContain('普攻 32');expect(pages[2]!.notes[0]).toContain('蓄力后 63');
  });
  it('卡面显示实时攻击与治疗值，不把公式叠在右上角',()=>{
    const s=fresh(),m=model(s);s.hand=[...s.hand,'healing_purr_1'];m.display=s;const html=renderBattle(m);
    expect(html).toContain('card-main">攻击 12');
    expect(html).toContain('card-text">范围 11–13');
    expect(html).toContain('card-main">血量 +12');
    expect(html).not.toContain('class="card-key"');
    s.boss.hp=114;const lowModel=model(s);lowModel.display=s;const low=renderBattle(lowModel);expect(low).toContain('card-main">攻击 15');
    s.comboCount=2;const comboModel=model(s);comboModel.display=s;const combo=renderBattle(comboModel);expect(combo).toContain('card-main">攻击 20');
    const withMiao={...s,hand:[...s.hand,'miao_descend_1'],boss:{...s.boss,burningTicks:2}};const burningModel=model(withMiao);burningModel.display=withMiao;const burning=renderBattle(burningModel);expect(burning).toContain('card-main">攻击 68');
    const whiteDownState={...s,cats:{...s.cats,white:{...s.cats.white,alive:false}}};const whiteDownModel=model(whiteDownState);whiteDownModel.display=whiteDownState;const whiteDown=renderBattle(whiteDownModel);expect(whiteDown).toContain('card-main">血量 +10');
  });
  it('选牌不让结束按钮变成出牌；常驻定位、手牌顺序和查看入口都保留',()=>{
    const s=fresh(),m=model(s);m.selected='claw_3';
    const html=renderBattle(m);expect(html).toContain('class="end-turn" data-action="end"');
    expect(html).toContain('class="play-card" data-action="play"');
    for(const cls of ['坦克','输出','治疗'])expect(html).toContain(cls);
    const ids=[...html.matchAll(/data-card="([^"]+)"/g)].map(m=>m[1]);expect(ids).toEqual(s.hand);
    expect(html).toContain('data-action="open-log"');expect(html).toContain('log-scroll');
  });
});
