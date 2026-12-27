// 世界观与专有名词常量：只服务规则理解。
import type { CatId } from '../../domain';

export const WORLD = {
  titleMain: '猫咪英雄',
  titleDot: ' · ',
  titleSub: '九命炉试炼',
  title: '猫咪英雄 · 九命炉试炼',
  subtitle: '一只猫、一只猫、一只猫，去把发条拆下来',
  lore: '炉火还亮着。三只猫已经等在门口。',
  forecourtName: '炉厅前庭',
  hallName: '九命炉厅',
  hallBanner: '九 命 炉 厅',
  trialOrigin: '三回合试炼',
  bossName: '机械鼠王',
  energyName: '火籽',
  shieldName: '壳',
  hpName: '命',
  turnName: '响',
  totalTurns: 10,
  shortCat: { orange: '橘猫', black: '黑猫', white: '白猫' } as Record<CatId, string>,
  catRole: { orange: '坦克 · 首伤−2', black: '输出 · 半血+3', white: '治疗 · 奶量+2' } as Record<CatId, string>,
  /** 战斗定位（直白版：坦克 / 输出 / 治疗）。 */
  catClass: { orange: '坦克', black: '输出', white: '治疗' } as Record<CatId, string>,
  /** 猫牌/名牌上常驻的短被动；完整口径见 COPY.catPassiveFull。 */
  catPassiveShort: { orange: '每响首次挨打 −2', black: '亮灯时 目标半血以下 伤 +3', white: '回血牌 +2' } as Record<CatId, string>,
  catInstinct: {
    orange: '每一响第一次挨打，少掉 2 点。',
    black: '目标生命低于一半时，打它多 3 点。',
    white: '它还亮着，呼噜就能多暖 2 点。',
  } as Record<CatId, string>,
} as const;

export const CAT_ORDER: readonly CatId[] = ['orange', 'black', 'white'];
