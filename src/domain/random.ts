import { RUNTIME_BASELINE } from '../data/runtime-baseline';
import type { EngineConfig } from './types';

export function mulberry32Next(state: number): { state: number; u: number } {
  const a = (state + 0x6D2B79F5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { state: a, u: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

export function pctFromU(u: number, config: EngineConfig = RUNTIME_BASELINE): number {
  const { min, count, step } = config.random.damagePercent;
  return min + Math.min(count - 1, Math.floor(u * count)) * step;
}

/** 返回新数组与继续后的流状态，不改变调用方数组。 */
export function fisherYates<T>(cards: readonly T[], state: number): { cards: T[]; state: number } {
  const shuffled = [...cards];
  let nextState = state >>> 0;
  for (let i = shuffled.length - 1; i >= 1; i--) {
    const next = mulberry32Next(nextState);
    nextState = next.state;
    const j = Math.floor(next.u * (i + 1));
    const old = shuffled[i]!;
    shuffled[i] = shuffled[j]!;
    shuffled[j] = old;
  }
  return { cards: shuffled, state: nextState };
}
