import type { CardTypeId, CatId, Command, GameEvent, GameState, GameStats, ResultKind } from '../src/domain';
import type { StrategyId } from '../src/sim/strategies';

export const CARD_ORDER: readonly CardTypeId[] = ['claw', 'tail_guard', 'fire_claw', 'wind_blade', 'water_veil', 'healing_purr', 'miao_descend'];
export const CAT_ORDER: readonly CatId[] = ['orange', 'black', 'white'];
export const RESULT_ORDER: readonly ResultKind[] = ['VICTORY', 'DEFEAT_WIPE', 'DEFEAT_TIMEOUT'];
export const CHARGE_TURNS = [2, 5, 8] as const;
export const STAT_FIELDS = ['cardsPlayed', 'damageDealtToBoss', 'overkillToBoss', 'damageTakenHp', 'damageTakenRaw', 'shieldAbsorbed', 'healingDone', 'healingOverflow', 'shieldOverflow', 'burnDamageDealt', 'overflowCount', 'reshuffleCount'] as const;
export type CardCounts = Record<CardTypeId, number>;
export interface TurnActions { play: number; end: number; byCard: CardCounts }
export type ChargeActions = Record<'T2' | 'T5' | 'T8', TurnActions>;
export interface ReplayStep { turn: number; cmd: Command; events: GameEvent[] }
export interface GameReplay { strategy: StrategyId; seed: number; initialEvents: GameEvent[]; steps: ReplayStep[] }
export interface GameRecord extends GameStats {
  strategy: StrategyId; seed: number; result: ResultKind; endedOnTurn: number; turns: number;
  catHp: Record<CatId, number>; remainingHp: number; bossHp: number;
  first3Cards: CardTypeId[]; last3Cards: CardTypeId[]; chargeTurnActionCounts: ChargeActions;
}
export interface SimulationTarget { primaryStrategy: StrategyId; winRate: readonly [number, number]; avgTurns: readonly [number, number] }
export const TARGET: SimulationTarget = { primaryStrategy: 'balanced', winRate: [0.5, 0.7], avgTurns: [6, 8] };
export interface StrategySummary {
  games: number; wins: number; winRate: number | null;
  avgTurns: number | null; avgTurnsWin: number | null; avgTurnsLose: number | null;
  avgRemainingHp: number | null; resultCounts: Record<ResultKind, number>;
  avgBossHp: number | null; avgDamageDealtToBoss: number | null; avgOverkillToBoss: number | null;
  avgDamageTakenHp: number | null; avgDamageTakenRaw: number | null; avgShieldAbsorbed: number | null;
  avgHealingDone: number | null; avgHealingOverflow: number | null; avgShieldOverflow: number | null;
  avgBurnDamageDealt: number | null; avgCardsPlayed: number | null; avgOverflowCount: number | null; avgReshuffleCount: number | null;
  playedByName: CardCounts; rolePlayedShare: Record<'damage' | 'shield' | 'heal', number | null>;
  topCards: { cardType: CardTypeId; count: number; share: number | null }[];
  turnHistogram: Record<string, number>; winTurnHistogram: Record<string, number>; lossTurnHistogram: Record<string, number>;
  chargeTurnActionCounts: ChargeActions;
}
export interface SimulationChecks {
  paired: boolean; complete: boolean; balancedWinRateInRange: boolean; balancedAvgTurnsInRange: boolean; targetMet: boolean;
}
export function cardCounts(): CardCounts { return Object.fromEntries(CARD_ORDER.map(id => [id, 0])) as CardCounts; }
export function chargeCounts(): ChargeActions {
  return Object.fromEntries(CHARGE_TURNS.map(t => [`T${t}`, { play: 0, end: 0, byCard: cardCounts() }])) as ChargeActions;
}
export function zeroStats(): GameStats {
  return { cardsPlayed: 0, playedByName: cardCounts(), damageDealtToBoss: 0, overkillToBoss: 0, damageTakenHp: 0, damageTakenRaw: 0, shieldAbsorbed: 0, healingDone: 0, healingOverflow: 0, shieldOverflow: 0, burnDamageDealt: 0, overflowCount: 0, reshuffleCount: 0 };
}
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
function count(value: number, name: string): void { assert(Number.isSafeInteger(value) && value >= 0, `${name} 必须是非负安全整数`); }

/** 独立按事件复算引擎统计；燃烧用实际 HP 差，过量单列，盾不算 HP。 */
export function statsFromEvents(events: readonly GameEvent[]): GameStats {
  const s = zeroStats();
  for (const e of events) {
    switch (e.type) {
      case 'CARD_PLAYED': s.cardsPlayed++; s.playedByName[e.cardType]++; break;
      case 'BOSS_DAMAGED':
        s.damageDealtToBoss += e.hpBefore - e.hpAfter;
        s.overkillToBoss += Math.max(0, e.breakdown.total - (e.hpBefore - e.hpAfter)); break;
      case 'BURN_TICK': {
        const actual = e.hpBefore - e.hpAfter;
        s.damageDealtToBoss += actual; s.burnDamageDealt += actual;
        s.overkillToBoss += Math.max(0, e.damage - actual); break;
      }
      case 'CAT_DAMAGED': s.damageTakenHp += e.hpLoss; s.damageTakenRaw += e.raw; s.shieldAbsorbed += e.shieldAbsorbed; break;
      case 'HEALED': s.healingDone += e.actual; s.healingOverflow += e.overflow; break;
      case 'SHIELD_GAINED': s.shieldOverflow += e.overflow; break;
      case 'CARD_OVERFLOWED': s.overflowCount++; break;
      case 'DECK_RESHUFFLED': s.reshuffleCount++; break;
    }
  }
  for (const key of STAT_FIELDS) count(s[key], key);
  return s;
}
export function actionsFromReplay(steps: readonly ReplayStep[]): ChargeActions {
  const counts = chargeCounts();
  for (const step of steps) {
    assert(Number.isInteger(step.turn) && step.turn >= 1 && step.turn <= 10, '重放回合必须在 1..10');
    const plays = step.events.filter((e): e is Extract<GameEvent, { type: 'CARD_PLAYED' }> => e.type === 'CARD_PLAYED');
    if (step.cmd.type === 'PLAY_CARD') {
      assert(plays.length === 1 && plays[0]!.cardId === step.cmd.cardId, '出牌命令与成功 CARD_PLAYED 事件不一致');
    } else assert(plays.length === 0, '结束回合不得产生 CARD_PLAYED');
    if (!CHARGE_TURNS.some(t => t === step.turn)) continue;
    const c = counts[`T${step.turn}` as keyof ChargeActions];
    if (step.cmd.type === 'END_TURN') c.end++;
    else { c.play++; c.byCard[plays[0]!.cardType]++; }
  }
  return counts;
}
export function recordFromGame(state: GameState, replay: GameReplay): GameRecord {
  assert(state.result !== null && state.endedOnTurn !== null, '模拟必须到达终局');
  assert(replay.seed === state.seed, '重放与终局 seed 不同');
  const events = [...replay.initialEvents, ...replay.steps.flatMap(step => step.events)];
  const stats = statsFromEvents(events);
  for (const key of STAT_FIELDS) assert(stats[key] === state.stats[key], `引擎/事件统计不一致：${key}`);
  for (const key of CARD_ORDER) assert(stats.playedByName[key] === state.stats.playedByName[key], `引擎/事件出牌不一致：${key}`);
  assert(stats.damageDealtToBoss === state.boss.maxHp - state.boss.hp, 'Boss 实际扣血与事件累计不一致');
  const played = events.flatMap(e => e.type === 'CARD_PLAYED' ? [e.cardType] : []);
  const catHp = Object.fromEntries(CAT_ORDER.map(id => [id, state.cats[id].hp])) as Record<CatId, number>;
  const game: GameRecord = { strategy: replay.strategy, seed: replay.seed, result: state.result, endedOnTurn: state.endedOnTurn, turns: state.endedOnTurn,
    catHp, remainingHp: CAT_ORDER.reduce((sum, id) => sum + catHp[id], 0), bossHp: state.boss.hp, ...stats,
    first3Cards: played.slice(0, 3), last3Cards: played.slice(-3), chargeTurnActionCounts: actionsFromReplay(replay.steps) };
  validateGame(game);
  return game;
}
export function validateGame(g: GameRecord): void {
  assert(['balanced', 'aggressive', 'survival'].includes(g.strategy), '未知策略');
  assert(Number.isSafeInteger(g.seed) && g.seed >= 0 && g.seed <= 0xffffffff, 'seed 必须是 uint32');
  assert(RESULT_ORDER.includes(g.result), '未知终局结果');
  assert(CAT_ORDER.length === Object.keys(g.catHp).length && Object.keys(g.catHp).every(id => CAT_ORDER.includes(id as CatId)), 'catHp 必须恰有三猫键');
  assert(Number.isInteger(g.endedOnTurn) && g.endedOnTurn >= 1 && g.endedOnTurn <= 10 && g.turns === g.endedOnTurn, '终局回合/turns 无效');
  for (const key of STAT_FIELDS) count(g[key], key);
  count(g.bossHp, 'bossHp'); count(g.remainingHp, 'remainingHp');
  for (const id of CAT_ORDER) count(g.catHp[id], `catHp.${id}`);
  assert(g.remainingHp === CAT_ORDER.reduce((s, id) => s + g.catHp[id], 0), 'remainingHp 必须只计三猫 HP，不含盾');
  for (const id of CARD_ORDER) count(g.playedByName[id], `playedByName.${id}`);
  assert(Object.keys(g.playedByName).length === CARD_ORDER.length, 'playedByName 必须恰有七键');
  assert(CARD_ORDER.reduce((s, id) => s + g.playedByName[id], 0) === g.cardsPlayed, '七类牌计数之和不等于出牌数');
  for (const key of ['first3Cards', 'last3Cards'] as const) {
    assert(Array.isArray(g[key]) && g[key].length === Math.min(3, g.cardsPlayed), `${key} 长度不正确`);
    assert(g[key].every(id => CARD_ORDER.includes(id) && g.playedByName[id] > 0), `${key} 不是成功出牌类型`);
  }
  if (g.cardsPlayed <= 3) assert(JSON.stringify(g.first3Cards) === JSON.stringify(g.last3Cards), '不足三牌时首尾必须相同');
  assert(g.burnDamageDealt <= g.damageDealtToBoss, '燃烧实际伤害不可大于总实际伤害');
  assert(g.damageTakenHp <= g.damageTakenRaw && g.shieldAbsorbed <= g.damageTakenRaw, 'HP/盾统计不可超过原始伤害');
  assert(g.damageTakenHp + g.shieldAbsorbed <= g.damageTakenRaw, '盾吸收不可重复计入 HP 损失');
  assert(g.result !== 'VICTORY' || g.bossHp === 0, '胜利时 Boss 必须死亡');
  assert(g.result === 'VICTORY' || g.bossHp > 0, '败局 Boss 必须存活');
  assert(g.result !== 'DEFEAT_WIPE' || g.remainingHp === 0, '全灭时三猫 HP 必须为零');
  assert(g.result !== 'DEFEAT_TIMEOUT' || (g.endedOnTurn === 10 && g.remainingHp > 0), '超时必须发生于 T10 且有猫存活');
  assert(Object.keys(g.chargeTurnActionCounts).length === 3, 'chargeTurnActionCounts 必须有 T2/T5/T8');
  for (const t of CHARGE_TURNS) {
    const c = g.chargeTurnActionCounts[`T${t}`]; count(c.play, 'charge.play'); count(c.end, 'charge.end');
    assert(Object.keys(c.byCard).length === CARD_ORDER.length, '蓄力 byCard 必须有七牌键');
    assert(c.end <= 1, '每局每回合只可结束一次');
    for (const id of CARD_ORDER) count(c.byCard[id], `charge.byCard.${id}`);
    assert(CARD_ORDER.reduce((s, id) => s + c.byCard[id], 0) === c.play, '蓄力回合出牌分布不一致');
    assert(t <= g.endedOnTurn || (c.play === 0 && c.end === 0), '不可统计未到达回合的行动');
  }
}
const mean = (games: readonly GameRecord[], read: (g: GameRecord) => number): number | null => games.length ? games.reduce((sum, g) => sum + read(g), 0) / games.length : null;
function histogram(games: readonly GameRecord[]): Record<string, number> {
  const h: Record<string, number> = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i + 1), 0]));
  for (const g of games) h[String(g.endedOnTurn)]!++;
  return h;
}
export function summarizeStrategy(games: readonly GameRecord[]): StrategySummary {
  games.forEach(validateGame);
  assert(new Set(games.map(g => g.strategy)).size <= 1, '不可混合策略汇总');
  assert(new Set(games.map(g => g.seed)).size === games.length, '同策略出现重复 seed');
  const won = games.filter(g => g.result === 'VICTORY'), lost = games.filter(g => g.result !== 'VICTORY');
  const playedByName = cardCounts(), chargeTurnActionCounts = chargeCounts();
  for (const g of games) {
    for (const id of CARD_ORDER) playedByName[id] += g.playedByName[id];
    for (const t of CHARGE_TURNS) {
      const target = chargeTurnActionCounts[`T${t}`], from = g.chargeTurnActionCounts[`T${t}`];
      target.play += from.play; target.end += from.end;
      for (const id of CARD_ORDER) target.byCard[id] += from.byCard[id];
    }
  }
  const total = CARD_ORDER.reduce((s, id) => s + playedByName[id], 0);
  const share = (n: number) => total ? n / total : null;
  return { games: games.length, wins: won.length, winRate: games.length ? won.length / games.length : null,
    avgTurns: mean(games, g => g.endedOnTurn), avgTurnsWin: mean(won, g => g.endedOnTurn), avgTurnsLose: mean(lost, g => g.endedOnTurn),
    avgRemainingHp: mean(games, g => g.remainingHp), resultCounts: Object.fromEntries(RESULT_ORDER.map(r => [r, games.filter(g => g.result === r).length])) as Record<ResultKind, number>,
    avgBossHp: mean(games, g => g.bossHp), avgDamageDealtToBoss: mean(games, g => g.damageDealtToBoss), avgOverkillToBoss: mean(games, g => g.overkillToBoss),
    avgDamageTakenHp: mean(games, g => g.damageTakenHp), avgDamageTakenRaw: mean(games, g => g.damageTakenRaw), avgShieldAbsorbed: mean(games, g => g.shieldAbsorbed),
    avgHealingDone: mean(games, g => g.healingDone), avgHealingOverflow: mean(games, g => g.healingOverflow), avgShieldOverflow: mean(games, g => g.shieldOverflow),
    avgBurnDamageDealt: mean(games, g => g.burnDamageDealt), avgCardsPlayed: mean(games, g => g.cardsPlayed), avgOverflowCount: mean(games, g => g.overflowCount), avgReshuffleCount: mean(games, g => g.reshuffleCount),
    playedByName, rolePlayedShare: { damage: share(playedByName.claw + playedByName.fire_claw + playedByName.wind_blade + playedByName.miao_descend), shield: share(playedByName.tail_guard + playedByName.water_veil), heal: share(playedByName.healing_purr) },
    topCards: [...CARD_ORDER].sort((a, b) => playedByName[b] - playedByName[a] || CARD_ORDER.indexOf(a) - CARD_ORDER.indexOf(b)).slice(0, 3).map(cardType => ({ cardType, count: playedByName[cardType], share: share(playedByName[cardType]) })),
    turnHistogram: histogram(games), winTurnHistogram: histogram(won), lossTurnHistogram: histogram(lost), chargeTurnActionCounts };
}
export function validatePairing(games: readonly GameRecord[], seeds: readonly number[], strategies: readonly StrategyId[]): void {
  assert(seeds.length > 0 && strategies.length > 0, '种子和策略不能为空');
  assert(new Set(seeds).size === seeds.length && new Set(strategies).size === strategies.length, '种子/策略不可重复');
  assert(games.length === seeds.length * strategies.length, '缺局或多局，三策略必须配对');
  const keys = new Set<string>();
  for (const g of games) {
    validateGame(g); assert(seeds.includes(g.seed) && strategies.includes(g.strategy), '出现未声明 seed/策略');
    const key = `${g.strategy}:${g.seed}`; assert(!keys.has(key), '重复的策略/seed 对局'); keys.add(key);
  }
}
export function summarizeGames(games: readonly GameRecord[], strategies: readonly StrategyId[]): Partial<Record<StrategyId, StrategySummary>> {
  return Object.fromEntries(strategies.map(s => [s, summarizeStrategy(games.filter(g => g.strategy === s))]));
}
export function targetChecks(summary: Partial<Record<StrategyId, StrategySummary>>, target: SimulationTarget = TARGET): Omit<SimulationChecks, 'paired' | 'complete'> {
  const s = summary[target.primaryStrategy];
  const inRange = (v: number | null | undefined, range: readonly [number, number]) => typeof v === 'number' && v >= range[0] && v <= range[1];
  const balancedWinRateInRange = inRange(s?.winRate, target.winRate), balancedAvgTurnsInRange = inRange(s?.avgTurns, target.avgTurns);
  return { balancedWinRateInRange, balancedAvgTurnsInRange, targetMet: balancedWinRateInRange && balancedAvgTurnsInRange };
}
export const CSV_COLUMNS = ['strategy', 'seed', 'result', 'endedOnTurn', 'turns', 'remainingHp', 'catHpOrange', 'catHpBlack', 'catHpWhite', 'bossHp', 'cardsPlayed', 'playedByName', 'damageDealtToBoss', 'overkillToBoss', 'damageTakenHp', 'damageTakenRaw', 'shieldAbsorbed', 'healingDone', 'healingOverflow', 'shieldOverflow', 'burnDamageDealt', 'overflowCount', 'reshuffleCount', 'first3Cards', 'last3Cards'] as const;
export function csvCell(value: unknown): string {
  const s = String(value); return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
export function gameCsvRow(g: GameRecord): string[] {
  validateGame(g);
  const row: Record<string, unknown> = { ...g, catHpOrange: g.catHp.orange, catHpBlack: g.catHp.black, catHpWhite: g.catHp.white,
    playedByName: JSON.stringify(g.playedByName), first3Cards: g.first3Cards.join('|'), last3Cards: g.last3Cards.join('|') };
  return CSV_COLUMNS.map(k => csvCell(row[k]));
}
export function gamesCsv(games: readonly GameRecord[]): string { return [CSV_COLUMNS.join(','), ...games.map(g => gameCsvRow(g).join(','))].join('\r\n') + '\r\n'; }
export function mergedCsv(sets: readonly { mode: 'sample' | 'holdout'; games: readonly GameRecord[] }[]): string {
  return [['mode', ...CSV_COLUMNS].join(','), ...sets.flatMap(s => s.games.map(g => [s.mode, ...gameCsvRow(g)].join(',')))].join('\r\n') + '\r\n';
}
