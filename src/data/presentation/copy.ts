// 全部面向玩家的中文文案集中管理。渲染函数不硬编码中文句子。
// 禁用词（面向玩家）：构筑、流派、BD、Meta、闭环、节点、赋能、抓手、锚点、复盘、KPI、抽卡、养成。
import type { CatId, EngineConfig } from '../../domain';
import { RUNTIME_BASELINE } from '../runtime-baseline';
import { WORLD } from './world';

const short = (id: CatId) => WORLD.shortCat[id];

export const COPY = {
  // 前庭
  forecourtKicker: '出发前 · 备战',
  startButton: '点亮炉火，开始试炼',
  startHintOnce: '不用配牌，直接开打 · 十个回合内击败鼠王 · 遇到新情况时会有简短提示',
  openRules: '这怎么玩',
  openSettings: '声音与动态',
  teamTitle: '出发的三只猫',
  deckTitle: '这次带的十二张牌',
  deckSub: '七种牌，各用各的脾气 · 点一张看看',
  deckSubMobile: '左右滑 · 点一张看',
  forecourtTurnReturn: (turn: number, win: boolean, card: string, count: number) =>
    `上一局：第 ${turn} 响${win ? '胜' : '落败'}，${card} 用得最多（${count} 次）`,

  // 顶栏
  backToForecourt: '返回前庭',
  brandShort: '九命炉试炼',
  openLog: '战报',
  openSettingsShort: '设置',
  roundPlate: (n: number) => `第 <b>${n}</b> 响 / 共 10 响`,
  roundPlateAria: (n: number) => `第 ${n} 响，共 10 响`,
  bossElemName: '风',
  bossElementTag: '风属性',
  elemRuleHint: '火→风 1.5× 更疼 · 水→风 0.75× · 风 1.0×',
  elemRuleTitle: '鼠王是风属性。克制环是 火→风→水→火：克制 ×1.5、被克 ×0.75、同属性 ×1.0，只作用于伤害牌。打鼠王（风）：火→风 1.5×（更疼）、水→风 0.75×（被克）、风打风 1.0×；护盾、治疗、燃烧不吃倍率。',
  bossHpMeter: (name: string) => `${name}的生命，风属性`,

  // 意图
  intent: {
    normalTitle: '普攻',
    chargeTitle: '上发条',
    heavyTitle: '重击',
    normalTarget: (cat: CatId) => `要打 ${short(cat)}`,
    chargeTarget: '这一响不出手',
    heavyTarget: (cat: CatId) => `要打 ${short(cat)}`,
    predicted: (n: number) => `预计掉 ${n} 命`,
    chargeNum: '—',
    chargeNote: '它在攒劲；下一响是重击。趁现在多打它几下。',
    nextLabel: '下一响',
    nextNormal: '上发条 · 不打人',
    nextCharge: (dmg: number) => `重击 ${dmg} · 打当前命最少的猫`,
    nextHeavy: (dmg: number) => `普攻 ${dmg} · 打当前命最多的猫`,
    nextNone: '本局已结束',
    nextFinal: '这一响打完就分胜负，没有下一响',
    finalLabel: '终局',
    nextAria: (hint: string) => `下一响：${hint}`,
  },
  // 战斗日志 / 常驻回响
  feedTitle: '战报',
  feedRegionTitle: '最近战报',
  feedEmpty: '还没有动作——点一张手牌看效果',
  feedTurn: (turn: number, energy: number) => `第 ${turn} 回合 · 补充 ${energy} 枚火籽`,
  feedBossHit: (name: string, total: number, extra?: string) => `鼠王 −${total}（${name}${extra ? ` · ${extra}` : ''}）`,
  feedBurn: (damage: number, ticksAfter: number) => `燃烧 −${damage}（还剩 ${ticksAfter} 跳）`,
  feedShield: (cat: CatId, before: number, after: number) => `${short(cat)} 壳 ${before} → ${after}`,
  feedHeal: (cat: CatId, before: number, after: number) => `${short(cat)} 命 ${before} → ${after}`,
  feedCatHit: (cat: CatId, hpLoss: number, absorbed: number) => `${short(cat)} 挨打：掉 ${hpLoss} 命${absorbed > 0 ? `（壳挡 ${absorbed}）` : ''}`,
  feedBossCharge: '鼠王上发条 · 下一响重击',
  feedBossAct: (label: string, raw: number, cat: CatId | null) => `鼠王${label} ${raw}${cat ? ` → ${short(cat)}` : ''}`,
  feedOverflow: (name: string) => `手牌满了，「${name}」掉进弃牌堆`,

  // 猫与 Boss 检视
  catPassiveFull: (id: CatId, config: EngineConfig = RUNTIME_BASELINE) => {
    if (id === 'orange') return `每回合第一次受击，先减少 ${config.passives.orange.reduction} 点伤害，再扣护盾；护盾全挡住也会用掉这次减伤。`;
    if (id === 'black') return `黑猫存活、鼠王受击前生命已不足一半（上限 ${config.boss.maxHp} 时低于 ${config.boss.maxHp / 2}，不含等于）时，直接伤害牌结算后再 +${config.passives.black.bonus}，不吃倍率和浮动。黑猫倒下后失效。`;
    const heal = config.cards.find(c => c.id === 'healing_purr');
    const base = heal && 'healBase' in heal ? heal.healBase : 0;
    return `白猫存活时，治愈呼噜额外回复 ${config.passives.white.bonus} 点，从 +${base} 变成 +${base + config.passives.white.bonus}。白猫倒下后加成失效。`;
  },
  catDownNote: '猫倒下后被动失效；每回合能量仍固定补充到 3 点，存活的猫继续战斗。',
  catDownLabel: '倒下',
  catAimedLabel: '被盯上',
  catAimed: (type: 'normal' | 'heavy', dmg: number, hpLoss: number) => hpLoss > 0 ? `${type === 'heavy' ? '重击' : '普攻'} ${dmg} → 掉 ${hpLoss}` : `${type === 'heavy' ? '重击' : '普攻'} ${dmg} → 壳能挡住`,
  catRoleLabel: (id: CatId) => WORLD.catRole[id],
  catStats: (hp: number, max: number, shield: number) => `命 ${hp}/${max} · 壳 ${shield}`,
  bossInspect: '它的三招按固定顺序循环：普攻（打当前生命最多的猫）、蓄力（本回合不攻击，下次重击 +50%）、重击（打当前生命最低的猫）。具体数值以战斗页“详情”与上方意图栏为准。目标在意图刷新时就定下，这一响中途加壳或回命都不会换人。它怕火（火→风 ×1.5）；火会烧在它身上，每响末 −3，共两跳；只有鼠王会燃烧，你的猫不会被点燃。',
  pileTitle: '牌堆',
  pileDeckHead: (n: number) => `牌库（还剩 ${n} 张，下一张在上）`,
  pileDiscardHead: (n: number) => `弃牌（${n} 张）`,
  pileDeckNote: '牌库见当前抽牌顺序。牌库空了才洗回弃牌，洗回后的顺序不会提前显示。',
  pileEmpty: '空',

  // 火籽与牌堆
  energyLabel: '能量（火籽）',
  energyAlt: '能量',
  energyAria: (n: number, max: number) => `能量（火籽）${n}/${max}`,
  pileDeck: (n: number) => `牌库 <b>${n}</b>`,
  pileDiscard: (n: number) => `弃牌 <b>${n}</b>`,

  // 手牌区提示
  comboHint: (bonus: number) => `再接一张伤害牌：+${bonus}`,
  overflowWarning: '手牌满了：再抽到的牌会直接进弃牌',
  notEnough: (name: string, cost: number, left: number) => `火籽不够：「${name}」要 ${cost} 枚，这一响只剩 ${left} 枚。`,
  catDownCannotTarget: '这只猫的灯灭了，不能选它。',
  handNoteIdle: '点一张牌看效果 · 双击卡牌直接打出',
  inspectCard: '看牌说明',
  drawNote: '给它烧着了：本响末 −3，下响末 −3',
  healNote: (n: number) => `命 +${n}`,
  shieldNote: (n: number) => `壳 +${n}`,

  // 行动栏
  mainEnd: '结束这一响',
  mainEndSub: '结束回合 · 鼠王行动后抽 2 张',
  mainEndSubShort: '结束回合 · 行动后抽 2 张',
  mainPlay: (name: string) => `打出「${name}」`,
  mainPickCat: '先选一只猫',
  mainBusy: '行动中…',
  cancel: '取消',
  previewHintDesktop: '双击卡牌或点鼠王打出',
  previewHintMobile: '再点一次卡牌或点鼠王打出',
  autoEndNotice: '火籽用完了，自动结束这一响…',
  autoEndNoPlayable: '手里没有打得出的牌了，自动结束这一响…',
  ctxIdle: (n: number) => `还有 <b>${n} 枚火籽</b>没用：点一张手牌，看它会怎样`,
  ctxNoEnergy: '火籽用完了，或者不想再打：结束这一响',
  ctxSelected: (name: string, cost: number, left: number) => `已选「${name}」· 花 <b>${cost} 火籽</b>（还剩 ${left}）· 双击卡牌或点下方按钮打出`,
  ctxShieldNeedCat: (name: string) => `「${name}」要先点一只猫，再双击卡牌或点下方按钮`,
  ctxShieldPick: (name: string) => `再点一只猫：<b>${name}</b> 要给谁？（双击也可）`,
  ctxAnimating: '看它出手……点画面可以加快',
  ctxTipHeavy: (cat: CatId) => `重击 <b>45</b> 要打 ${WORLD.shortCat[cat]}：被盯上谁，这一响就打谁`,
  ctxTipCharge: '它在攒劲，这一响不出手——<b>趁现在多打它几下</b>',
  ctxTipNormal: (cat: CatId) => `普攻 <b>20</b> 要打命最多的 ${WORLD.shortCat[cat]}（按命数绝对值）`,
  ctxIdleEnd: '点一张手牌看效果，或结束这一响',

  // 预览
  previewDamage: (_exp: number, min: number, max: number) => `最小 ${min} · 最大 ${max}`,
  previewShield: (before: number, after: number) => `壳 ${before} → ${after}`,
  previewShieldOverflow: (ov: number) => `多的 ${ov} 点挡不住（上限 30）`,
  previewShieldNote: '挡 12 点 · 跨响留着',
  previewShieldWater: '挡 10 点 · 跨响留着',
  previewHeal: (n: number) => `命 +${n}`,
  previewHealNote: (whiteAlive: boolean) => whiteAlive ? '白猫还亮着 +2' : '白猫灯灭了，只回 10',
  previewHealFull: '到顶了',
  previewFire: (burning: boolean) => burning ? '续上火：仍是 <b>两跳</b>（本响末 −3，下响末 −3）' : '点燃：<b>本响末 −3，下响末 −3</b>',
  previewMiaoBurning: '<b>它身上有火 +10</b> → 40 × 1.5 = 60',
  previewMiaoNoBurn: '它身上没火：只有 30 × 1.5 = 45',
  previewWind: '打完 <b>摸一张牌</b>',
  previewClaw: '物理伤害：不被风克制，也不会被风减伤',
  comboTag: (step: number, bonus: number) => `连击 +${bonus}（第 ${step} 张）`,
  blackTag: '黑猫 +3（目标已低于半血）',
  comboNext: (left: number, bonus: number) => `连击 ${left}/2：再打 ${left} 张伤害牌，第 3 张起 +${bonus}`,

  // 摘要行
  sumSelectedDamage: (name: string, exp: number, min: number, max: number, note?: string) =>
    `已选 <b>${name}</b> → 鼠王 ${exp}（${min}–${max}）${note ? ` · ${note}` : ''}`,
  sumSelectedHeal: (name: string, cat: CatId) => `已选 <b>${name}</b> → 给 ${WORLD.shortCat[cat]} 回血（点别的猫可以换）`,
  sumSelectedShieldNoTarget: (name: string) => `已选 <b>${name}</b> → 再点一只猫，决定给谁`,
  sumSelectedShield: (name: string, cat: CatId, before: number, after: number) =>
    `已选 <b>${name}</b> → ${WORLD.shortCat[cat]} 壳 ${before} → ${after}（点别的猫可以换）`,
  sumHeavy: (cat: CatId) => `重击 <b>45</b> 要打 ${WORLD.shortCat[cat]}：被盯上谁，这一响就打谁`,
  sumCharge: '它在攒劲，这一响不出手——<b>趁现在多打它几下</b>',
  sumNormal: (cat: CatId) => `普攻 <b>20</b> 要打命最多的 ${WORLD.shortCat[cat]}（按命数绝对值）`,
  sumNone: '点一张手牌看效果，或结束这一响',

  // 收招字幕
  capPlayDamage: (name: string, dmg: number, extra: string) => `${name} → 鼠王 −${dmg}${extra ? `（${extra}）` : ''}`,
  capPlayCombo: '第三张接上了！伤害 +5',
  capPlayShield: (cat: CatId, before: number, after: number) => `${WORLD.shortCat[cat]} 壳 ${before} → ${after}`,
  capPlayHeal: (cat: CatId, before: number, after: number) => `${WORLD.shortCat[cat]} 命 ${before} → ${after}`,
  capBurn: '发条缝里的火 −3',
  capBurnKill: '发条断了。',
  capCharge: '鼠王开始上发条……下一响是重击',
  capHeavyShield: (cat: CatId, absorb: number, loss: number) => `重锤落下！壳碎了 ${absorb} 点，${short(cat)} 掉了 ${loss} 点命`,
  capHeavyNoLoss: (cat: CatId, absorb: number) => `重锤落下！壳碎了 ${absorb} 点，${short(cat)} 一点命没掉`,
  capHeavyBare: (cat: CatId, loss: number) => `重锤落下！${short(cat)} 掉了 ${loss} 点命`,
  capNormalShield: (cat: CatId, absorb: number, loss: number) => `落锤！${short(cat)} 壳挡 ${absorb} 点，掉了 ${loss} 点命`,
  capNormalBare: (cat: CatId, loss: number) => `落锤！${short(cat)} 掉了 ${loss} 点命`,
  capOrange: '橘猫的旧围裙挡了 2 点',
  capDown: (cat: CatId) => `${WORLD.shortCat[cat]} 的灯灭了……`,
  capTurn: (n: number, energy: number) => `第 ${n} 回合开始：补充 ${energy} 枚火籽，抽 2 张牌`,
  capOverflow: (name: string) => `手牌满了，${name} 掉进弃牌堆`,
  capReshuffle: '弃牌重新洗回牌库',
  capBlack: '鼠王的壳裂过一半——黑猫闻到了，伤害 +3',
  capWin: '发条断了！',
  capWipe: '三盏灯都灭了……',
  capTimeout: '第十响钟过了，它的发条又上满了',
  endTitle: (result: 'VICTORY' | 'DEFEAT_WIPE' | 'DEFEAT_TIMEOUT') => result === 'VICTORY' ? '发条断了！' : result === 'DEFEAT_WIPE' ? '三盏灯都灭了……' : '发条又上满了……',
  endSub: (result: 'VICTORY' | 'DEFEAT_WIPE' | 'DEFEAT_TIMEOUT') => result === 'VICTORY' ? '鼠王倒下，九命炉的火还亮着' : result === 'DEFEAT_WIPE' ? '三只猫的灯都熄了' : '十响走完，鼠王还没倒',

  // 浮字
  floatDamage: (n: number) => `−${n}`,
  floatHeal: (n: number) => `+${n}`,
  floatShield: (n: number) => `壳 +${n}`,
  floatShieldOverflow: (n: number) => `多的 ${n} 点挡不住`,

  // 事件式教学在 ui/lesson.ts；已移除入场长简介、六步强制课与推荐代算。

  // 入场
  transitionTitleA: '九命炉厅',
  transitionTitleB: '第 1 响 · 共 10 响',
  transitionSkip: '点击任意处跳过',

  // 设置
  settingsTitle: '设置',
  setSound: '声音',
  setSoundNote: '默认关闭；开启后播放选牌、出牌、受击和结算音效。',
  setReduced: '减少动态',
  setReducedNote: '转场即时、不震屏、不闪白，字幕和数字仍会显示；关掉后恢复全部动画',
  setFlash: '允许大动作闪白',
  setFlashNote: '连击与终结时的亮闪；关掉只留柔和描边',
  setRemind: '结束前提醒',
  setRemindNote: '还有牌可出时，先提醒，再点确认结束；可按 Esc 取消。',
  aboutLine: (seed: number) => `固定开局种子 ${seed} · 原创静态小游戏 · 无存档`,

  // 覆盖层
  overlayClose: '关闭',
  overlayClosed: (name: string) => `已关闭${name}。`,
  logTitle: '战报 · 这一局每一步',
  logEmpty: '这一局还没有动作。',
  exitTitle: '暂停本局',
  exitBody: (turn: number) => `现在是第 ${turn} 回合。你可以继续战斗、重新开始本关，或返回前庭。`,
  exitContinue: '继续战斗',
  exitForecourt: '回前庭',
  exitRestart: '重新开始',
  inspectTitle: '看一看',

  // 结算
  resultTitle: {
    VICTORY: '发条断了',
    DEFEAT_WIPE: '三灯皆灭',
    DEFEAT_TIMEOUT: '发条上满',
  },
  resultSub: {
    VICTORY: '鼠王停在半空，齿轮散了一地。',
    DEFEAT_WIPE: '炉厅暗了下来，三盏猫火都灭了。',
    DEFEAT_TIMEOUT: '第十响钟过了，它的发条又上满了。',
  },
  // 结算页明确显示“胜利/失败”（飘带 + 印章同一口径）。
  resultRibbon: { VICTORY: '试 炼 通 过', DEFEAT_WIPE: '试 炼 失 败', DEFEAT_TIMEOUT: '试 炼 失 败' },
  resultSeal: { VICTORY: '胜', DEFEAT_WIPE: '负', DEFEAT_TIMEOUT: '负' },
  resultEndedLabel: '结束回合',
  resultEnded: (turn: number) => `${turn}<small>回合 / 共 10 回合</small>`,
  resultDealtLabel: '对鼠王造成伤害',
  resultDealt: (n: number) => `${n}<small>点伤害</small>`,
  resultTakenLabel: '承受伤害',
  resultTaken: (n: number) => `${n}<small>点伤害</small>`,
  resultShieldAbsorbed: (n: number) => `护盾吸收伤害 <b>${n}</b> 点`,
  resultTopCard: (name: string, count: number) => `本局最常用 <b>${name} ×${count}</b>`,
  resultMaxHit: (n: number, by: string) => `最高单次 <b>${n}</b> 点（${by}）`,
  resultRemainLabel: '剩余血量',
  resultRemain: (sum: number, cap: number) => `${sum}<small>/ ${cap} 点</small>`,
  resultCatsLabel: '三只猫各自剩余血量',
  resultAgain: '重开（同一开局）',
  resultForecourt: '回前庭',
  resultSmall: '重开：同一个开局，重新来过；不用刷新页面。',
  resultAgainAria: '用同一个开局种子重开',
  resultCarryCaptions: {
    VICTORY: '让它一直烧：火顺着发条缝，把劲都泄了。',
    DEFEAT_WIPE: '三盏灯都灭了。再点一次火，这次换个顺序。',
    DEFEAT_TIMEOUT: '第十响钟过了，它的发条又上满了。',
  },
  resultQuote: {
    burn: '让它一直烧：火顺着发条缝，把劲都泄了。',
    combo: '三爪连拍：牌接上节拍，发条一下就松了。',
    brace: '先攒壳，再等它捶：重锤全落在壳上。',
    keepalive: '谁都不能倒：三盏灯，一盏没灭。',
    fast: '快刀：炉火还没烧旺，发条就断了。',
    win: '发条断了。炉火还亮着。',
    nearWin: (hp: number) => `就差一点！它只剩 ${hp} 点，再来一次。`,
    whiteFirst: '白猫的灯先灭了：下次先给它留个壳。',
    heavyWipe: '重锤太狠：它盯上谁，就提前给谁攒壳。',
    wipe: '三盏灯都灭了。再点一次火，这次换个顺序。',
    slow: '打得不够快：它上发条的时候不出手，那是最该抢输出的一响。',
    almost: '只差一口气！十响用完了，它还没倒下。',
    timeout: '第十响钟过了，它的发条又上满了。',
  },

  // 路线标签（只读描述；结算牌用，不出现在战场上催人）
  routeTag: {
    label: {
      combo: '连击触发',
      brace: '护盾承伤',
      burn: '燃烧伤害',
      keepalive: '全员存活',
    },
    text: {
      combo: (n: number) => `共 ${n} 张伤害牌触发连击（第 3 张起每张 +5）`,
      brace: (n: number) => `护盾共吸收 ${n} 点伤害`,
      burn: (n: number) => `燃烧持续造成 ${n} 点伤害`,
      keepalive: (n: number) => `治疗共回复 ${n} 点，三猫全部存活`,
    },
  },

  // 牌检视的补充说明
  cardMore: {
    claw: '最朴素的一张：1 火籽换 12 点。它算进连击——本响第 3 张伤害牌起，每张再多 5 点。',
    tail_guard: '给一只猫加 12 点壳，最多攒到 30；壳跨响保留，先挡伤害再掉命。选中后默认给鼠王这响要打的那只猫，点别的猫可以换。',
    fire_claw: '火克风：18 × 1.5 = 27。命中的话，鼠王开始燃烧：本响结束烧 3，下响结束再烧 3。已经烧着时再打，只是把火续回两跳。只会点燃鼠王，你的猫不会被点燃。',
    wind_blade: '风打风不疼也不亏：10 × 1。伤害结算后先摸一张牌，再进弃牌堆（风刃离手后最多补到 8 张，不会因为自己爆牌）。',
    water_veil: '水打风是 ×0.75，但它是护盾牌，不造伤害：只给一只猫挡 10 点、跨响留着。本作里只有鼠王会着火，你的猫不会被点燃，所以水幕没有火要浇。',
    healing_purr: '选中后默认给伤势最重的猫：按血量百分比（当前命 ÷ 上限）最低来选，同比例时 橘→黑→白（例如橘猫 62/80 比黑猫 60/60 更需要治疗）。想奶别的猫，点它就能换。回 10 点，白猫还亮着回 12 点。不会超过上限，也不会复活倒下的猫。',
    miao_descend: '火克风：30 × 1.5 = 45。它身上已经有火时，基础 +10 → 40 × 1.5 = 60。它不会把火打灭。',
  } as Record<string, string>,

  // 键盘/读屏
  ariaHand: '你的手牌',
  ariaArena: '九命炉厅战场',
  ariaBoss: '机械鼠王',
  ariaIntent: (label: string, num: string, target: string) => `鼠王意图：${label} ${num} ${target}`,
} as const;
