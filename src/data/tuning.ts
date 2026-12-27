import { RUNTIME_BASELINE } from './runtime-baseline';
import type { EngineConfig } from '../domain/types';

/** 可调数值白名单与取值范围；未列入路径的参数保持基线不变。 */
export const TUNING_RULES = {
  'boss.maxHp': { min: 220, max: 300, step: 5 },
  'boss.cycle[0].damage': { min: 16, max: 70, step: 1 },
  'boss.cycle[2].baseDamage': { min: 30, max: 60, step: 1 },
  'boss.cycle[2].chargedDamage': { min: 38, max: 90, step: 1 },
  'cards[0].damageBase': { min: 9, max: 15, step: 1 },
  'cards[1].shieldBase': { min: 9, max: 30, step: 1 },
  'cards[2].damageBase': { min: 13, max: 23, step: 1 },
  'cards[3].damageBase': { min: 7, max: 13, step: 1 },
  'cards[4].shieldBase': { min: 7, max: 13, step: 1 },
  'cards[4].cost': { min: 0, max: 1, step: 1 },
  'cards[5].healBase': { min: 7, max: 13, step: 1 },
  'cards[6].damageBase': { min: 21, max: 39, step: 1 },
} as const;
export type TuningPath = keyof typeof TUNING_RULES;
export type TuningOverrides = Readonly<Partial<Record<TuningPath, number>>>;
export type BalanceTag = 'base' | `r${number}` | 'final';
type Mutable<T> = T extends object ? { -readonly [K in keyof T]: Mutable<T[K]> } : T;
export interface TuningHistoryEntry {
  round: number;
  label: BalanceTag;
  change: { parameter: TuningPath; before: number; after: number }
    | { parameters: readonly { parameter: TuningPath; before: number; after: number }[] };
  hypothesis: string;
  expected: string;
  sampleResult: unknown;
  decision: string;
  remainingRisk: string;
  effectiveConfigSha: string;
  otherStrategies: unknown;
}

/**
 * 先完整校验、再生成副本；任一未知/越界/非整数/错误步长都拒绝整次覆盖。
 * 支持等价数字点路径 cards.0.damageBase（与 cards[0].damageBase 同时出现时拒绝）。
 * 单参数与组合比较在记录中明确区分；这里应用已登记的累计有效 map。
 */
export function applyTuningOverrides(overrides: Readonly<Record<string, unknown>>,
  baseline: EngineConfig = RUNTIME_BASELINE): EngineConfig {
  if (!overrides || Array.isArray(overrides)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(overrides))) {
    throw new TypeError('数值调整必须是点路径到数值的映射');
  }
  if (Object.getOwnPropertySymbols(overrides).length) throw new TypeError('数值调整不接受 Symbol 键');
  const checked: [TuningPath, number][] = [];
  const seen = new Set<string>();
  // 不依赖 enumerable 标志：每一个自有字符串键都必须校验，不能静默漏掉覆盖。
  for (const rawPath of Object.getOwnPropertyNames(overrides)) {
    const value = overrides[rawPath];
    const path = rawPath.replace(/\.(\d+)(?=\.|$)/g, '[$1]');
    if (!Object.hasOwn(TUNING_RULES, path)) throw new RangeError(`不允许调整的参数：${rawPath}`);
    if (seen.has(path)) throw new RangeError(`数值调整路径重复：${path}`);
    const key = path as TuningPath;
    const { min, max, step } = TUNING_RULES[key];
    if (typeof value !== 'number' || !Number.isSafeInteger(value)
      || value < min || value > max || (value - min) % step !== 0) {
      throw new RangeError(`数值超出允许范围或步长不符：${rawPath}`);
    }
    checked.push([key, value]);
    seen.add(path);
  }
  const config = structuredClone(baseline) as Mutable<EngineConfig>;
  for (const [path, value] of checked) {
    // 仅有上表精确白名单键能进入这里，永不解释调用方提供的任意属性链。
    switch (path) {
      case 'boss.maxHp': config.boss.maxHp = value; break;
      case 'boss.cycle[0].damage': config.boss.cycle[0].damage = value; break;
      case 'boss.cycle[2].baseDamage': config.boss.cycle[2].baseDamage = value; break;
      case 'boss.cycle[2].chargedDamage': config.boss.cycle[2].chargedDamage = value; break;
      case 'cards[0].damageBase': config.cards[0].damageBase = value; break;
      case 'cards[1].shieldBase': config.cards[1].shieldBase = value; break;
      case 'cards[2].damageBase': config.cards[2].damageBase = value; break;
      case 'cards[3].damageBase': config.cards[3].damageBase = value; break;
      case 'cards[4].shieldBase': config.cards[4].shieldBase = value; break;
      case 'cards[4].cost': config.cards[4].cost = value; break;
      case 'cards[5].healBase': config.cards[5].healBase = value; break;
      case 'cards[6].damageBase': config.cards[6].damageBase = value; break;
    }
  }
  return config;
}


/** 最终定稿数值：7 张卡牌全部保持需求原值，只上调 Boss 生命值（260→290）与普攻（20→68），重击保持 30/45。 */
export const TUNING_OVERRIDES: TuningOverrides = {
  'boss.maxHp': 290,
  'boss.cycle[0].damage': 68,
};
export const BALANCE_TAG: BalanceTag = 'final';
export const TUNING_HISTORY: readonly TuningHistoryEntry[] = [
  {
    round: 1, label: 'base',
    change: { parameter: 'boss.maxHp', before: 260, after: 260 },
    hypothesis: '基线对照：每回合能量固定为 3 且不累积，卡牌与 Boss 全部使用需求原值，用三组策略检验原值下的攻守取舍。',
    expected: '若需求原值胜率已在 50%–70%，则不做数值调整；否则按最小改动收敛。',
    sampleResult: { sampleWinRate: 1.0, sampleAvgTurns: 6.8, holdoutWinRate: 1.0, holdoutAvgTurns: 6.95, games: 20 },
    decision: '基线过于宽松：均衡与纯攻在样本和独立验证均为 100% 胜率，无需防守也能稳定通关，进入定向调参。',
    remainingRisk: '只加 Boss 血量而不改变每次攻击的威胁，玩家仍可无视血线全攻。',
    effectiveConfigSha: 'baseline-raw-values',
    otherStrategies: { sample: { aggressive: { winRate: 1.0, avgTurns: 6.45 }, survival: { winRate: 0.95, avgTurns: 9.05 } }, holdout: { aggressive: { winRate: 1.0, avgTurns: 6.55 }, survival: { winRate: 0.95, avgTurns: 9.3 } } },
  },
  {
    round: 2, label: 'r01',
    change: { parameter: 'boss.maxHp', before: 260, after: 290 },
    hypothesis: '只把 Boss 血量从 260 提到 290、普攻仍为 20，测试单加血能否把均衡胜率压进 50%–70%。',
    expected: '延长 Boss 存活时间从而提高减员压力，使均衡胜率降至 50%–70%。',
    sampleResult: { sampleWinRate: 1.0, sampleAvgTurns: 7.35, holdoutWinRate: 1.0, holdoutAvgTurns: 7.45 },
    decision: '假设被证伪：普攻 20 打橘猫只掉 18，前 7 回合 Boss 仅出手 5 次，总伤害不足以击穿治疗与护盾，均衡两批仍 100% 胜；同时过度防守开始出现超时（胜率 65%）。只加血拉大攻守胜率差，不形成有效取舍。',
    remainingRisk: '继续单纯堆血量会使失败集中于超时而非战斗抉择。',
    effectiveConfigSha: 'probe-hp290-normal20',
    otherStrategies: { sample: { aggressive: { winRate: 1.0, avgTurns: 7.1 }, survival: { winRate: 0.65, avgTurns: 9.75 } }, holdout: { aggressive: { winRate: 1.0, avgTurns: 7.2 }, survival: { winRate: 0.65, avgTurns: 9.9 } } },
  },
  {
    round: 3, label: 'r02',
    change: { parameter: 'boss.cycle[0].damage', before: 20, after: 68 },
    hypothesis: '反向消融：Boss 血量保持 260，只把普攻从 20 提到 68（超过黑/白猫 60 血上限），验证“普攻越过脆皮血线”的独立效果。',
    expected: '高普攻制造掉血威胁，使护盾/治疗成为必要选择，均衡胜率落入 50%–70%。',
    sampleResult: { sampleWinRate: 0.8, sampleAvgTurns: 7.95, holdoutWinRate: 0.95, holdoutAvgTurns: 8.3 },
    decision: '样本 80% 看似接近，但独立验证飙到 95%，且纯攻在样本 100%、验证 95%——Boss 260 血在玩家输出火力下死得太快，高普攻来不及形成持续压力，纯攻几乎不被惩罚。单独改普攻不稳定。',
    remainingRisk: '需要同时提高 Boss 存活回合数，让高普攻有足够出手次数兑现威胁。',
    effectiveConfigSha: 'probe-hp260-normal68',
    otherStrategies: { sample: { aggressive: { winRate: 1.0, avgTurns: 6.65 }, survival: { winRate: 0.55, avgTurns: 9.4 } }, holdout: { aggressive: { winRate: 0.95, avgTurns: 6.7 }, survival: { winRate: 0.4, avgTurns: 9.65 } } },
  },
  {
    round: 4, label: 'final',
    change: { parameters: [
      { parameter: 'boss.maxHp', before: 260, after: 290 },
      { parameter: 'boss.cycle[0].damage', before: 20, after: 68 },
    ] },
    hypothesis: '把 r01 的“Boss 存活更久”与 r02 的“普攻越过脆皮血线”组合：290 血让 Boss 能站住约 8–9 回合，68 普攻逼玩家在奶/盾上花能量；重击保持 30/45，卡牌 12 张全部保持原值。',
    expected: '均衡在样本与独立验证均落在 50%–70%，纯攻在验证集降到不超过均衡，过度防守显著走低，且败局主要由减员而非超时造成。',
    sampleResult: { sampleWinRate: 0.6, sampleAvgTurns: 8.75, holdoutWinRate: 0.55, holdoutAvgTurns: 9.0, sampleTimeout: 0, holdoutTimeout: 0 },
    decision: '冻结为最终交付数值：均衡样本 60%（12/20）、验证 55%（11/20）均在区间内；纯攻验证降至 50%（低于均衡 55%），过度防守仅 25%/10%，攻守奶取舍成立。仅调 Boss 两处，12 张卡牌 100% 保留题面原值。',
    remainingRisk: '平均回合 8.75/9.0 高于 6–8 参考区间（败局均在第 8–10 回合减员结束而非提前崩盘），后续若需压缩时长应优先评估缩短 Boss 循环或微调手牌结构，而非继续抬普攻。',
    effectiveConfigSha: 'final-hp290-normal68',
    otherStrategies: { sample: { aggressive: { winRate: 0.8, avgTurns: 7.0 }, survival: { winRate: 0.25, avgTurns: 9.7 } }, holdout: { aggressive: { winRate: 0.5, avgTurns: 7.0 }, survival: { winRate: 0.1, avgTurns: 9.8 } } },
  },
];
export const EFFECTIVE_CONFIG: EngineConfig = applyTuningOverrides(TUNING_OVERRIDES);
