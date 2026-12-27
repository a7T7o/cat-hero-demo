import type { EngineConfig } from '../../domain';
export interface RulesPage {
  page: 1 | 2 | 3 | 4 | 5 | 6;
  fig: 'goal' | 'energy' | 'intent' | 'shield' | 'fire' | 'combo';
  heading: string; lead: string; notes: string[];
}
/** 发布数值只有一个来源；规则页不把旧基线数字冒充当前数值。 */
export function rulesPages(config: EngineConfig): readonly RulesPage[] {
  const card=(id:string)=>config.cards.find(c=>c.id===id)!;
  const normal=config.boss.cycle.find(c=>c.turnType==='normal')!;
  const heavy=config.boss.cycle.find(c=>c.turnType==='heavy')!;
  const fire=card('fire_claw'),miao=card('miao_descend'),water=card('water_veil'),heal=card('healing_purr'),tail=card('tail_guard');
  const f='damageBase' in fire?fire.damageBase:0,m='damageBase' in miao?miao.damageBase:0;
  const bonus='conditionalBaseBonus' in miao?miao.conditionalBaseBonus:0;
  const shield='shieldBase' in water?water.shieldBase:0,h='healBase' in heal?heal.healBase:0;
  return [
    {page:1,fig:'goal',heading:'十回合内，击败机械鼠王。',lead:`鼠王有 ${config.boss.maxHp} 点血量。`,notes:[
      '三猫全倒，或者第十个回合结束时鼠王仍活着，都会失败。',
      '结束后可以直接重开，恢复同一个开局，不必刷新页面。',
      '顶部显示鼠王血量和状态；意图预告这一回合要打谁、打多少，以及下一回合的动作。',
    ]},
    {page:2,fig:'energy',heading:'每回合 3 点能量，不累积。',lead:'底部能量（火籽）每回合重置为 3 点，没用完的不会带到下一回合。',notes:[
      `卡牌左上角是费用，每回合固定拥有 ${config.energy.perTurn} 点能量（火籽）。`,
      `起手 ${config.hand.openingDraw} 张，第 1 回合不另抽；第 2 回合起每次抽 ${config.hand.drawPerTurnFromTurn2} 张。上限 ${config.hand.maxSize} 张，多出的直接进入弃牌堆。`,
      '牌库空了会把弃牌洗回来。点牌提起，右键或长按看说明；桌面双击、触屏再点或按“打出”确认。支援牌默认有目标，点别的活猫可换，不会当场施放。',
    ]},
    {page:3,fig:'intent',heading:'先看意图，再决定出什么。',lead:'脚底光环和虚线指向鼠王已经锁定的猫。',notes:[
      `普攻 ${'damage' in normal?normal.damage:0}，锁定生命最多的猫；蓄力时不攻击；重击基础 ${'baseDamage' in heavy?heavy.baseDamage:0}，蓄力后 ${'chargedDamage' in heavy?heavy.chargedDamage:0}，锁定生命最少的猫。`,
      '加盾或回血不会让本回合的锁定对象改变。猫血条红色段是预计损失，白色数字是当前血量、红色数字是受击后预计值；真正受击前不会扣血。',
      '护盾、橘猫减伤都计入预告。燃烧会先结算；若它已足以击败鼠王，不再预告鼠王命中。',
    ]},
    {page:4,fig:'shield',heading:'护盾先挡，血量后掉。',lead:`护盾可以跨回合保留，上限 ${config.shield.perCatCap} 点。`,notes:[
      `橘猫每回合首次受到伤害先减 ${config.passives.orange.reduction}，再扣护盾。猫倒下后被动失效。`,
      `铁尾防御花 ${tail.cost} 枚火籽，给予 ${'shieldBase' in tail ? tail.shieldBase : 0} 护盾；水幕花 ${water.cost} 枚，给予 ${shield} 护盾，能量够就能打出。水幕还能清除已有燃烧，但当前鼠王不会点燃猫。`,
      `治愈呼噜基础回复 ${h}，白猫存活时额外 +${config.passives.white.bonus}。默认选失血比例最多的活猫，选中后可点其他猫更换。`,
    ]},
    {page:5,fig:'fire',heading:'火打风更疼。',lead:'火→风→水→火：克制 ×1.5，逆克 ×0.75，同属性 ×1.0。',notes:[
      `鼠王是风：火焰爪 ${f} ×1.5≈${Math.round(f*1.5)}，并点燃 ${config.burn.ticksPerApplication} 次，每回合末 −${config.burn.bossDamagePerTick}。`,
      `燃烧中的鼠王会让喵神降临基础伤害增加 ${bonus}：(${m}+${bonus})×1.5≈${Math.round((m+bonus)*1.5)}。再次点燃刷新次数，不叠加每次伤害。`,
      `伤害浮动为 ${config.random.damagePercent.min}%–${config.random.damagePercent.max}%，预览显示期望值，详细说明给出范围。护盾、治疗、燃烧不吃元素倍率。`,
    ]},
    {page:6,fig:'combo',heading:'同一回合，多打伤害牌。',lead:`第 ${config.combo.damageCardThreshold} 张伤害牌起，每张多 ${config.combo.bonus} 点。`,notes:[
      `黑猫存活，且鼠王受击前生命不足一半（${config.boss.maxHp} 时严格低于 ${config.boss.maxHp/2}，不含等于）时，直接伤害牌再 +${config.passives.black.bonus}，在倍率取整后添加。`,
      '护盾与治疗不增加伤害牌计数，也不会中断这一回合的计数。',
      '鼠王按“普攻→蓄力→重击”循环；十响之内击败它，不能只守不攻。',
    ]},
  ];
}
// 历史测试与说明的基线入口；运行时使用 rulesPages(model.config)。
import { RUNTIME_BASELINE } from '../runtime-baseline';
export const RULES_PAGES = rulesPages(RUNTIME_BASELINE);
