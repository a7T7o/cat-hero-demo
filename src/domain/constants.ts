import { RUNTIME_BASELINE } from '../data/runtime-baseline';

export const DEFAULT_SEED = RUNTIME_BASELINE.defaultSeed;
export const RULES_VERSION = RUNTIME_BASELINE.rulesVersion;
/** 规则 1.0.0 完整派生基线的 canonicalJson SHA-256；由基线测试独立复算。 */
export const CONFIG_SHA256 = '13fe4c571d92db59076b8fc341be6463505082aeeeb2a6a9922d2791a26699cd';
/** 固定胜负规则，不属于数值调参白名单。 */
export const TURN_LIMIT = 10;
export const CAT_IDS = ['orange', 'black', 'white'] as const;
export const CARD_TYPES = ['claw', 'tail_guard', 'fire_claw', 'wind_blade',
  'water_veil', 'healing_purr', 'miao_descend'] as const;
