import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BASELINE_CONFIG, CONFIG_SHA256, DEFAULT_SEED, RULES_VERSION } from '../../src/data/baseline';
import { RUNTIME_BASELINE } from '../../src/data/runtime-baseline';
import { EFFECTIVE_CONFIG } from '../../src/data/tuning';
import { createInitialState, endTurn, playCard } from '../../src/domain';
import { getCandidates } from '../../src/sim/strategies';
import type { CardTypeId, GameEvent, GameState, ResultKind } from '../../src/domain';
import type { StrategyId } from '../../src/sim/strategies';
import { CARD_ORDER, CSV_COLUMNS, TARGET, actionsFromReplay, cardCounts, chargeCounts, csvCell, gamesCsv, mergedCsv, recordFromGame, statsFromEvents, summarizeGames, summarizeStrategy, targetChecks, validateGame, validatePairing, zeroStats } from '../../scripts/sim-stats';
import type { GameRecord, GameReplay, ReplayStep } from '../../scripts/sim-stats';
import { HOLDOUT_EXISTS, canonicalJson, modeNames, planOutputs, safeRulesVersion, safeToken, sha256, sourcePath, writePlannedOutputs, writeReportOutputs } from '../../scripts/sim-io';
import type { Artifact, SeedsMode } from '../../scripts/sim-io';
import { assertSameIdentity, buildDocument, renderReport, validateDocument, validateReportPair } from '../../scripts/sim-report';
import type { SimulationDocument, SimulationMeta } from '../../scripts/sim-report';
import { main, simulateGame } from '../../scripts/simulate';

// 这里全部为自造且明确标记的统计测试夹具，不是游戏实测、sample 或 holdout 数据。
function record(seed: number, result: ResultKind, turn: number, played: CardTypeId[] = [], extra: Partial<GameRecord> = {}): GameRecord {
  const counts = cardCounts(); for (const id of played) counts[id]++;
  const catHp = result === 'DEFEAT_WIPE' ? { orange: 0, black: 0, white: 0 } : { orange: 7, black: 3, white: 1 };
  return { strategy: 'balanced', seed, result, endedOnTurn: turn, turns: turn, catHp,
    remainingHp: catHp.orange + catHp.black + catHp.white, bossHp: result === 'VICTORY' ? 0 : 7,
    ...zeroStats(), cardsPlayed: played.length, playedByName: counts,
    first3Cards: played.slice(0, 3), last3Cards: played.slice(-3), chargeTurnActionCounts: chargeCounts(), ...extra };
}
function syntheticEvents(): GameEvent[] {
  const payloads = [
    { type: 'CARD_PLAYED', cardId: 'claw_1', cardType: 'claw', cardName: '测试夹具爪击', cost: 1, energyAfter: 2 },
    { type: 'BOSS_DAMAGED', cardId: 'claw_1', cardType: 'claw', cardName: '测试夹具爪击', pct: 100, elementMult: '1/1',
      breakdown: { base: 11, element: 'physical', elemNum: 1, elemDen: 1, pct: 100, exactNumerator: 1100, exactDenominator: 100, roundedBase: 11, blackBonus: 0, comboBonus: 0, total: 11 }, hpBefore: 15, hpAfter: 4, comboCountAfter: 1 },
    { type: 'BURN_TICK', damage: 3, hpBefore: 4, hpAfter: 1, ticksBefore: 2, ticksAfter: 1 },
    { type: 'BURN_TICK', damage: 3, hpBefore: 1, hpAfter: 0, ticksBefore: 1, ticksAfter: 0 },
    { type: 'CAT_DAMAGED', source: 'boss', turn: 1, targetCatId: 'orange', raw: 20, orangeReduction: 2, afterReduction: 18,
      shieldBefore: 11, shieldAbsorbed: 11, shieldAfter: 0, hpBefore: 30, hpAfter: 23, hpLoss: 7, overkill: 0, downed: false },
    { type: 'HEALED', targetCatId: 'orange', targetName: '测试夹具橘猫', base: 12, whiteBonus: 2, before: 75, after: 80, actual: 5, overflow: 7 },
    { type: 'SHIELD_GAINED', targetCatId: 'orange', requested: 12, before: 29, after: 30, gained: 1, overflow: 11 },
    { type: 'CARD_OVERFLOWED', cardId: 'claw_3', cardType: 'claw', cardName: '测试夹具', handSize: 8 },
    { type: 'DECK_RESHUFFLED', deckCount: 2, discardBeforeCount: 2 },
  ];
  return payloads.map((e, i) => ({ ...e, seq: i + 1, generation: 1 })) as GameEvent[];
}
function fixtureDocument(mode: SeedsMode = 'sample', seed = 41): SimulationDocument {
  const meta: SimulationMeta = {
    generatedAt: '2001-02-03T04:05:06.000Z', label: 'TEST_FIXTURE', command: 'TEST FIXTURE ONLY — not a simulation run',
    rulesVersion: RULES_VERSION, baselineConfigSha: CONFIG_SHA256, balanceTag: 'base',
    effectiveConfigSha: sha256(canonicalJson(RUNTIME_BASELINE)), effectiveConfig: RUNTIME_BASELINE, defaultSeed: DEFAULT_SEED,
    seedsMode: mode, seeds: [seed], seedsOverridden: true, strategies: ['balanced'], strategySpecVersion: '1.0',
    nodeVersion: 'test-fixture', npmVersion: 'test-fixture', sourceHashes: Object.fromEntries([
      'src/data/baseline.ts', 'src/data/tuning.ts', 'src/domain/types.ts', 'src/sim/strategies.ts', 'scripts/simulate.ts',
    ].map(p => [p, 'a'.repeat(64)])), gamesPlayed: 1, target: TARGET, tuningHistory: [],
    replayFile: `replay_${mode}_TEST_FIXTURE.json`, replaySha256: sha256('{"testFixtureOnly":true}\n'),
  };
  return buildDocument(meta, [record(seed, 'VICTORY', 4, ['claw'])]);
}
vi.mock('node:fs', async importOriginal => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return { ...actual, writeFileSync: vi.fn(actual.writeFileSync) };
});
const directories: string[] = [];
function temp(): string { const dir = mkdtempSync(join(tmpdir(), 'ds-simulation-unit-fixture-')); directories.push(dir); return dir; }
afterEach(() => { vi.restoreAllMocks(); for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function parseCsv(input: string): string[][] {
  const rows: string[][] = [], row: string[] = []; let cell = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted;
    } else if (ch === ',' && !quoted) { row.push(cell); cell = ''; }
    else if (ch === '\n' && !quoted) { row.push(cell.endsWith('\r') ? cell.slice(0, -1) : cell); rows.push([...row]); row.length = 0; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  if (quoted) throw new Error('test CSV parser: unmatched quote');
  return rows;
}

describe('[SIM-04] 独立统计，所有数字来自自造测试记录', () => {
  it('胜率用该策略全部局作分母，败局均值包含全灭和超时，盾不计剩余HP', () => {
    const games = [record(11, 'VICTORY', 4, ['claw'], { catHp: { orange: 9, black: 4, white: 2 }, remainingHp: 15, damageTakenHp: 4, damageTakenRaw: 20, shieldAbsorbed: 14 }),
      record(12, 'DEFEAT_WIPE', 6, ['tail_guard']), record(13, 'DEFEAT_TIMEOUT', 10, ['healing_purr'], { catHp: { orange: 3, black: 0, white: 0 }, remainingHp: 3 })];
    const s = summarizeStrategy(games);
    expect(s.games).toBe(3); expect(s.wins).toBe(1); expect(s.winRate).toBe(1 / 3);
    expect(s.avgTurns).toBe(20 / 3); expect(s.avgTurnsWin).toBe(4); expect(s.avgTurnsLose).toBe(8);
    expect(s.resultCounts).toEqual({ VICTORY: 1, DEFEAT_WIPE: 1, DEFEAT_TIMEOUT: 1 });
    expect(s.avgRemainingHp).toBe(6); expect(s.avgDamageTakenHp).toBe(4 / 3);
    expect(s.avgDamageTakenRaw).toBe(20 / 3); expect(s.avgShieldAbsorbed).toBe(14 / 3);
    expect(s.turnHistogram).toEqual({ '1': 0, '2': 0, '3': 0, '4': 1, '5': 0, '6': 1, '7': 0, '8': 0, '9': 0, '10': 1 });
    expect(Object.values(s.turnHistogram).reduce((a, b) => a + b, 0)).toBe(3);
    expect(Object.values(s.winTurnHistogram).reduce((a, b) => a + b, 0)).toBe(1);
    expect(Object.values(s.lossTurnHistogram).reduce((a, b) => a + b, 0)).toBe(2);
    for (let t = 1; t <= 10; t++) expect(s.turnHistogram[String(t)]).toBe(s.winTurnHistogram[String(t)]! + s.lossTurnHistogram[String(t)]!);
  });
  it('无样本全部均值/比率为null，不伪造0或NaN；只赢/只输分母分别处理', () => {
    const empty = summarizeStrategy([]);
    for (const [k, value] of Object.entries(empty)) if (k.startsWith('avg') || k === 'winRate') expect(value, k).toBeNull();
    expect(empty.rolePlayedShare).toEqual({ damage: null, shield: null, heal: null });
    expect(empty.topCards.map(c => c.share)).toEqual([null, null, null]);
    expect(empty.playedByName).toEqual(cardCounts());
    expect(Object.values(empty.turnHistogram)).toEqual(Array(10).fill(0));
    expect(targetChecks({ balanced: empty }).targetMet).toBe(false);
    expect(summarizeStrategy([record(1, 'VICTORY', 3)]).avgTurnsLose).toBeNull();
    expect(summarizeStrategy([record(1, 'DEFEAT_WIPE', 8)]).avgTurnsWin).toBeNull();
    expect(JSON.stringify(empty)).not.toContain('NaN');
  });
  it('直伤与burn实际扣HP相加一次，燃烧尾跳过量独立；原始受击/盾/HP分开', () => {
    const s = statsFromEvents(syntheticEvents());
    expect(s).toEqual({ cardsPlayed: 1, playedByName: { ...cardCounts(), claw: 1 },
      damageDealtToBoss: 15, overkillToBoss: 2, burnDamageDealt: 4, damageTakenHp: 7, damageTakenRaw: 20,
      shieldAbsorbed: 11, healingDone: 5, healingOverflow: 7, shieldOverflow: 11, overflowCount: 1, reshuffleCount: 1 });
    const direct = syntheticEvents().find(e => e.type === 'BOSS_DAMAGED')!;
    if (direct.type !== 'BOSS_DAMAGED') throw new Error('test fixture');
    const overkill = { ...direct, hpBefore: 4, hpAfter: 0 };
    expect(statsFromEvents([overkill])).toMatchObject({ damageDealtToBoss: 4, overkillToBoss: 7, burnDamageDealt: 0 });
  });
  it('前3/尾3按成功打出顺序，重复实例保留；draw/discard不算出牌；T2/T5/T8只计到达行动', () => {
    let seq = 1;
    const play = (turn: number, cardId: string, cardType: CardTypeId): ReplayStep => ({ turn, cmd: { type: 'PLAY_CARD', cardId }, events: [{ seq: seq++, generation: 1, type: 'CARD_PLAYED', cardId, cardType, cardName: '自造统计夹具', cost: 1, energyAfter: 1 }] });
    const end = (turn: number): ReplayStep => ({ turn, cmd: { type: 'END_TURN' }, events: [] });
    const steps = [play(1, 'claw_2', 'claw'), play(2, 'wind_blade_1', 'wind_blade'), play(2, 'tail_guard_1', 'tail_guard'), end(2),
      play(5, 'healing_purr_1', 'healing_purr'), end(5), play(8, 'claw_1', 'claw'), end(8)];
    const replay: GameReplay = { strategy: 'balanced', seed: 777, initialEvents: [{ seq: 90, generation: 1, type: 'CARD_DRAWN', cardId: 'miao_descend_1', cardType: 'miao_descend', cardName: '只抽未出', handSize: 5 }], steps };
    const s: GameState = structuredClone(createInitialState(777, 1, RUNTIME_BASELINE));
    s.result = 'DEFEAT_TIMEOUT'; s.endedOnTurn = 10; s.turn = 10; s.stats = statsFromEvents([...replay.initialEvents, ...steps.flatMap(s => s.events)]);
    const g = recordFromGame(s, replay);
    expect(g.first3Cards).toEqual(['claw', 'wind_blade', 'tail_guard']);
    expect(g.last3Cards).toEqual(['tail_guard', 'healing_purr', 'claw']);
    expect(g.playedByName).toEqual({ ...cardCounts(), claw: 2, wind_blade: 1, tail_guard: 1, healing_purr: 1 });
    expect(g.chargeTurnActionCounts.T2).toEqual({ play: 2, end: 1, byCard: { ...cardCounts(), wind_blade: 1, tail_guard: 1 } });
    expect(g.chargeTurnActionCounts.T5).toEqual({ play: 1, end: 1, byCard: { ...cardCounts(), healing_purr: 1 } });
    expect(g.chargeTurnActionCounts.T8).toEqual({ play: 1, end: 1, byCard: { ...cardCounts(), claw: 1 } });
    const short = recordFromGame({ ...s, stats: statsFromEvents(steps[0]!.events) }, { ...replay, initialEvents: [], steps: steps.slice(0, 1) });
    expect(short.first3Cards).toEqual(['claw']); expect(short.last3Cards).toEqual(['claw']);
  });
  it('拒绝命令与事件不一致、引擎统计不一致，以及未到回合的伪行动', () => {
    expect(() => actionsFromReplay([{ turn: 2, cmd: { type: 'PLAY_CARD', cardId: 'claw_1' }, events: [] }])).toThrow('CARD_PLAYED');
    const event = syntheticEvents()[0]!;
    expect(() => actionsFromReplay([{ turn: 2, cmd: { type: 'END_TURN' }, events: [event] }])).toThrow('结束回合');
    const g = record(1, 'VICTORY', 1);
    g.chargeTurnActionCounts.T2.end = 1;
    expect(() => validateGame(g)).toThrow('未到达回合');
    const state = structuredClone(createInitialState(777, 1, RUNTIME_BASELINE));
    state.result = 'DEFEAT_TIMEOUT'; state.endedOnTurn = 10; state.stats.cardsPlayed = 1;
    expect(() => recordFromGame(state, { strategy: 'balanced', seed: 777, initialEvents: [], steps: [] })).toThrow('cardsPlayed');
  });
  it('七牌总数、角色占比分母是全部出牌；top3次数降序且同次按牌表顺序', () => {
    const g = record(1, 'VICTORY', 7, ['healing_purr', 'tail_guard', 'claw', 'healing_purr', 'fire_claw', 'claw']);
    const s = summarizeStrategy([g]);
    expect(s.playedByName).toEqual({ ...cardCounts(), claw: 2, tail_guard: 1, fire_claw: 1, healing_purr: 2 });
    expect(s.rolePlayedShare).toEqual({ damage: 3 / 6, shield: 1 / 6, heal: 2 / 6 });
    expect(s.topCards).toEqual([{ cardType: 'claw', count: 2, share: 2 / 6 }, { cardType: 'healing_purr', count: 2, share: 2 / 6 }, { cardType: 'tail_guard', count: 1, share: 1 / 6 }]);
    expect(s.avgCardsPlayed).toBe(6);
    expect(CARD_ORDER.reduce((n, k) => n + s.playedByName[k], 0)).toBe(s.games * s.avgCardsPlayed!);
  });
  it('每策略种子严格配对，拒绝缺局、重复、多余；三策略汇总不混分母', () => {
    const strategies: StrategyId[] = ['balanced', 'aggressive', 'survival'], seeds = [51, 52];
    const games = strategies.flatMap((strategy, i) => seeds.map(seed => ({ ...record(seed, i === 0 ? 'VICTORY' : 'DEFEAT_TIMEOUT', i === 0 ? 6 : 10), strategy })));
    expect(() => validatePairing(games, seeds, strategies)).not.toThrow();
    const summaries = summarizeGames(games, strategies);
    expect(summaries.balanced?.winRate).toBe(1); expect(summaries.aggressive?.winRate).toBe(0); expect(summaries.survival?.games).toBe(2);
    expect(() => validatePairing(games.slice(1), seeds, strategies)).toThrow('缺局');
    expect(() => validatePairing([games[0]!, games[0]!, ...games.slice(2)], seeds, strategies)).toThrow('重复');
    expect(() => validatePairing([{ ...games[0]!, seed: 53 }, ...games.slice(1)], seeds, strategies)).toThrow('未声明');
    expect(() => summarizeStrategy([games[0]!, games[2]!])).toThrow('混合策略');
  });
  it('同核内存集成：非正式seed=777三策略均终局，全部命令/事件精确重放（不是sample/holdout）', () => {
    for (const strategy of ['balanced', 'aggressive', 'survival'] as const) {
      const first = simulateGame(777, strategy, RUNTIME_BASELINE);
      expect(first.replay.steps.length).toBeLessThanOrEqual(200);
      expect(first.game.result).not.toBeNull();
      const second = simulateGame(777, strategy, RUNTIME_BASELINE, { ...first.replay, expectedGame: first.game });
      expect(second).toEqual(first);
    }
  });
  it('目标两端均含，缺少 balanced 或空样本不得 targetMet', () => {
    const balanced = summarizeStrategy([record(1, 'VICTORY', 6), record(2, 'DEFEAT_WIPE', 6)]);
    expect(targetChecks({ balanced })).toEqual({ balancedWinRateInRange: true, balancedAvgTurnsInRange: true, targetMet: true });
    expect(targetChecks({ balanced: { ...balanced, winRate: 0.7, avgTurns: 8 } }).targetMet).toBe(true);
    expect(targetChecks({ balanced: { ...balanced, winRate: 0.70001 } }).targetMet).toBe(false);
    expect(targetChecks({}).targetMet).toBe(false);
  });
  it('坏数据不能以JSON的null遮蔽NaN，不能把盾/HP重复累加，不能伪造全灭/超时', () => {
    expect(() => validateGame(record(1, 'VICTORY', 3, [], { damageTakenHp: NaN }))).toThrow('damageTakenHp');
    expect(() => validateGame(record(1, 'VICTORY', 3, [], { damageTakenHp: 10, shieldAbsorbed: 11, damageTakenRaw: 20 }))).toThrow('重复计入');
    expect(() => validateGame(record(1, 'DEFEAT_TIMEOUT', 9))).toThrow('超时');
    expect(() => validateGame(record(1, 'DEFEAT_WIPE', 9, [], { remainingHp: 11, catHp: { orange: 7, black: 3, white: 1 } }))).toThrow('全灭');
  });
});

describe('生效EFFECTIVE_CONFIG默认seed有限回归（各一局，不跑sample/holdout）', () => {
  it('均衡策略在默认 20261215 胜利，使用真实护盾和治疗，最多200步', () => {
    expect(DEFAULT_SEED).toBe(20261215);
    const { game, replay } = simulateGame(DEFAULT_SEED, 'balanced', EFFECTIVE_CONFIG);
    expect(game.result).toBe('VICTORY');
    expect(game.bossHp).toBe(0);
    expect(game.damageDealtToBoss).toBe(290);
    expect(game.endedOnTurn).toBe(9);
    expect(game.shieldAbsorbed).toBeGreaterThan(0);
    expect(game.healingDone).toBeGreaterThan(0);
    expect(replay.steps.length).toBeLessThanOrEqual(200);
    const plays = replay.steps.flatMap(step => step.events.filter(event => event.type === 'CARD_PLAYED'));
    expect(plays.some(event => event.cardType === 'tail_guard' && event.cost === 1)).toBe(true);
    expect(plays.some(event => event.cardType === 'water_veil' && event.cost === 1)).toBe(true);
    expect(plays.some(event => event.cardType === 'healing_purr' && event.cost === 1)).toBe(true);
  });
  it('攻不守（纯攻零盾零奶）：只出伤害牌，不使用任何盾或奶，最多200步', () => {
    // aggressive也有共享救命优先，不能拿它冒充“完全不防守”。
    // 这里只过滤非伤害候选，不改src策略/引擎/配置，不看牌库或RNG，也不为结果调权重。
    let s = createInitialState(DEFAULT_SEED, 1, EFFECTIVE_CONFIG);
    let steps = 0;
    for (; s.result === null && steps < 200; steps++) {
      const damage = getCandidates(s, EFFECTIVE_CONFIG).filter(candidate => candidate.preview.kind === 'damage');
      damage.sort((a, b) => b.offenseScore - a.offenseScore || a.cost - b.cost
        || a.cardTableOrder - b.cardTableOrder || a.handIndex - b.handIndex || a.targetOrder - b.targetOrder);
      const action = damage[0]?.action;
      const result = action
        ? playCard(s, { type: 'PLAY_CARD', ...action }, EFFECTIVE_CONFIG)
        : endTurn(s, EFFECTIVE_CONFIG);
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(`攻不守测试命令被拒绝：${result.error.code}`);
      s = result.state;
    }
    expect(steps).toBeLessThanOrEqual(200);
    expect(['VICTORY', 'DEFEAT_WIPE', 'DEFEAT_TIMEOUT']).toContain(s.result);
    expect(s.phase).toBe('GAME_OVER');
    expect(s.stats.cardsPlayed).toBeGreaterThan(0);
    expect(s.stats.damageDealtToBoss).toBeGreaterThan(0);
    expect(s.stats.playedByName.tail_guard).toBe(0);
    expect(s.stats.playedByName.water_veil).toBe(0);
    expect(s.stats.playedByName.healing_purr).toBe(0);
    expect(s.stats.healingDone).toBe(0);
    expect(s.stats.shieldAbsorbed).toBe(0);
  });
});

describe('[SIM-03/04] CSV、报告与身份均由测试夹具独立复算', () => {
  it('CSV列序固定，正确转义对象、首尾卡；合并只加mode不混算', () => {
    const sample = record(1, 'VICTORY', 7, ['claw', 'fire_claw', 'tail_guard', 'healing_purr']);
    const holdoutFixture = record(2, 'DEFEAT_TIMEOUT', 10, ['wind_blade']);
    const rows = parseCsv(gamesCsv([sample]));
    expect(rows[0]).toEqual([...CSV_COLUMNS]); expect(rows[1]).toHaveLength(25);
    const values = Object.fromEntries(CSV_COLUMNS.map((key, index) => [key, rows[1]![index]]));
    expect(values.strategy).toBe('balanced'); expect(values.seed).toBe('1'); expect(values.catHpOrange).toBe('7');
    expect(values.turns).toBe(values.endedOnTurn); expect(values.winRateGroup).toBeUndefined();
    expect(JSON.parse(values.playedByName!)).toEqual(sample.playedByName);
    expect(values.first3Cards).toBe('claw|fire_claw|tail_guard'); expect(values.last3Cards).toBe('fire_claw|tail_guard|healing_purr');
    const merged = parseCsv(mergedCsv([{ mode: 'sample', games: [sample] }, { mode: 'holdout', games: [holdoutFixture] }]));
    expect(merged[0]).toEqual(['mode', ...CSV_COLUMNS]); expect(merged[1]![0]).toBe('sample'); expect(merged[2]![0]).toBe('holdout');
    expect(merged.slice(1).every(row => row.length === 26)).toBe(true);
    expect(parseCsv(`${csvCell('a,"b"\n中')}\r\n`)).toEqual([['a,"b"\n中']]);
  });
  it('schema固定字段齐全，独立篡改summary/checks/指纹/样本数会被拒绝', () => {
    const doc = fixtureDocument(); expect(() => validateDocument(doc)).not.toThrow();
    for (const key of ['generatedAt', 'rulesVersion', 'baselineConfigSha', 'balanceTag', 'effectiveConfigSha', 'effectiveConfig', 'defaultSeed', 'seedsMode', 'seeds', 'strategies', 'strategySpecVersion', 'nodeVersion', 'npmVersion', 'sourceHashes', 'gamesPlayed', 'target', 'tuningHistory']) expect(doc.meta).toHaveProperty(key);
    const wrongSummary = structuredClone(doc); wrongSummary.summaryByStrategy.balanced!.wins++;
    expect(() => validateDocument(wrongSummary)).toThrow('独立复算');
    const wrongCheck = structuredClone(doc); wrongCheck.checks.targetMet = true;
    expect(() => validateDocument(wrongCheck)).toThrow('独立复算');
    const wrongHash = structuredClone(doc); wrongHash.meta.effectiveConfigSha = 'f'.repeat(64);
    expect(() => validateDocument(wrongHash)).toThrow('指纹');
    const wrongGames = structuredClone(doc); wrongGames.meta.gamesPlayed = 2;
    expect(() => validateDocument(wrongGames)).toThrow('gamesPlayed');
  });
  it('合并必须同规则、配置、balanceTag、source版本和label；旧结果不以当前src重新冒充', () => {
    const a = fixtureDocument(), b = fixtureDocument('holdout', 42);
    expect(() => validateReportPair(a, b)).not.toThrow();
    for (const key of ['rulesVersion', 'balanceTag', 'effectiveConfigSha', 'baselineConfigSha', 'strategySpecVersion', 'label'] as const) {
      const changed = structuredClone(b); (changed.meta as unknown as Record<string, unknown>)[key] = 'different';
      expect(() => assertSameIdentity(a, changed), key).toThrow('混拼');
    }
    const changedSource = structuredClone(b); changedSource.meta.sourceHashes['src/domain/types.ts'] = 'b'.repeat(64);
    expect(() => assertSameIdentity(a, changedSource)).toThrow('sourceHashes');
    const changedConfig = structuredClone(b); (changedConfig.meta.effectiveConfig.boss as { maxHp: number }).maxHp = 265;
    changedConfig.meta.effectiveConfigSha = sha256(canonicalJson(changedConfig.meta.effectiveConfig));
    expect(() => validateReportPair(a, changedConfig)).toThrow('effectiveConfigSha');
    expect(() => validateReportPair(a, fixtureDocument('holdout', 41))).toThrow('重叠');
    expect(() => validateReportPair(b)).toThrow('sample');
  });
  it('报告含主表、逐局、差距、首尾牌、分布、charge行动、死因、零调参与未验证，不把无样本写0', () => {
    const sample = fixtureDocument(), other = fixtureDocument('holdout', 42);
    const report = renderReport(sample, other, 'TEST FIXTURE REPORT COMMAND');
    for (const token of ['sample（独立统计', 'holdout（独立统计', '平均承受HP损失', 'balanced 目标检查', '高于上限 30.00%', '低于下限 2', '逐局记录', '最先3张', '最后3张', 'Top 3', 'T2', 'T5', 'T8', '死因', '全灭', '超时', '零调参', '源文件 SHA-256', '未由本模拟验证真机', '不依据保留集调参', 'N/A']) expect(report).toContain(token);
    expect(report).not.toContain('D:/'); expect(report).not.toContain('C:\\');
  });
  it('--report 仅读自造文件并创建派生CSV/MD，不重跑、不改JSON/重放，第二次拒绝覆盖', async () => {
    const dir = temp(), sample = fixtureDocument(), other = fixtureDocument('holdout', 42);
    const samplePath = join(dir, `sim_sample_TEST_FIXTURE_${RULES_VERSION}.json`), otherPath = join(dir, `sim_holdout_TEST_FIXTURE_${RULES_VERSION}.json`);
    const replay = '{"testFixtureOnly":true}\n';
    writeFileSync(samplePath, JSON.stringify(sample)); writeFileSync(otherPath, JSON.stringify(other));
    writeFileSync(join(dir, sample.meta.replayFile), replay); writeFileSync(join(dir, other.meta.replayFile), replay);
    const before = [samplePath, otherPath].map(p => readFileSync(p, 'utf8'));
    await main(['--report', samplePath]);
    expect(readFileSync(join(dir, 'report_TEST_FIXTURE.md'), 'utf8')).toContain('TEST FIXTURE ONLY');
    expect(parseCsv(readFileSync(join(dir, `sim_merged_TEST_FIXTURE_${RULES_VERSION}.csv`), 'utf8'))).toHaveLength(3);
    expect([samplePath, otherPath].map(p => readFileSync(p, 'utf8'))).toEqual(before);
    await expect(main(['--report', samplePath])).rejects.toThrow('报告已存在');
  });
});

describe('[SIM-03/07] 写入保护仅操作临时自造证据，绝不访问正式保留集', () => {
  function artifacts(names: string[], n = 1): Artifact[] { return names.map(name => ({ name, content: name.endsWith('.json') ? JSON.stringify({ TEST_FIXTURE_ONLY: true, n }) : `TEST_FIXTURE_ONLY ${n}\n` })); }
  it('sample同label默认拒绝；显式覆盖前归档旧JSON/CSV/report/replay，记录原因与hash', () => {
    const dir = temp(), first = planOutputs(dir, 'sample', 'FIXTURE', '1.0.0');
    const original = artifacts(first.names); writePlannedOutputs(first, original);
    writeFileSync(join(dir, 'report_FIXTURE.md'), 'TEST_FIXTURE_ONLY merged report');
    writeFileSync(join(dir, 'sim_merged_FIXTURE_1.0.0.csv'), 'TEST_FIXTURE_ONLY merged csv');
    const before = new Map(readdirSync(dir).map(name => [name, readFileSync(join(dir, name), 'utf8')]));
    expect(() => planOutputs(dir, 'sample', 'FIXTURE', '1.0.0')).toThrow('同 label');
    const replacement = planOutputs(dir, 'sample', 'FIXTURE', '1.0.0', true, '测试夹具：旧数据被更正，保留原字节');
    expect(replacement.archive?.reason).toContain('测试夹具'); expect(replacement.archive?.files).toHaveLength(6);
    const next = artifacts(replacement.names, 2);
    next[0]!.content = JSON.stringify({ TEST_FIXTURE_ONLY: true, meta: { supersedes: replacement.archive } });
    writePlannedOutputs(replacement, next);
    for (const f of replacement.archive!.files) {
      expect(readFileSync(join(dir, f.archivedAs), 'utf8')).toBe(before.get(f.name));
      expect(sha256(readFileSync(join(dir, f.archivedAs)))).toBe(f.sha256);
    }
    expect(JSON.parse(readFileSync(join(dir, replacement.names[0]!), 'utf8')).meta.supersedes.reason).toContain('保留原字节');
    expect(readdirSync(dir)).not.toContain('.simulation-write.lock');
  });
  it.each([0, 1, 2, 3])('holdout任一旧产物（索引%i）存在都拒绝且不写其它文件，即便换label或allow-overwrite', index => {
    const dir = temp(), name = modeNames('holdout', 'FIXTURE_OLD', '1.0.0')[index]!;
    writeFileSync(join(dir, name), 'TEST_FIXTURE_ONLY unmodified');
    expect(() => planOutputs(dir, 'holdout', 'FIXTURE_NEW', '2.0.0')).toThrow(HOLDOUT_EXISTS);
    expect(() => planOutputs(dir, 'holdout', 'FIXTURE_OLD', '1.0.0', true)).toThrow('不接受');
    expect(readdirSync(dir)).toEqual([name]); expect(readFileSync(join(dir, name), 'utf8')).toBe('TEST_FIXTURE_ONLY unmodified');
  });
  it('label前缀不等于同label：base归档不碰base_r01，也不碰异常扩展名', () => {
    const dir = temp();
    const untouched = ['sim_sample_base_r01_1.0.0.json', 'sim_sample_base_1.0.0xjson', 'sim_merged_base_r01_1.0.0.csv', 'report_sample_base_r01.md'];
    for (const name of untouched) writeFileSync(join(dir, name), 'TEST_FIXTURE_ONLY OTHER LABEL');
    const plan = planOutputs(dir, 'sample', 'base', '1.0.0', true);
    expect(plan.archive).toBeNull(); writePlannedOutputs(plan, artifacts(plan.names));
    for (const name of untouched) expect(readFileSync(join(dir, name), 'utf8')).toBe('TEST_FIXTURE_ONLY OTHER LABEL');
  });
  it('存在同label保留集后，冻结sample即便--allow-overwrite也不得覆盖', () => {
    const dir = temp(); writeFileSync(join(dir, 'sim_holdout_FIXTURE_1.0.0.json'), 'TEST_FIXTURE_ONLY');
    expect(() => planOutputs(dir, 'sample', 'FIXTURE', '1.0.0', true)).toThrow('冻结 sample');
  });
  it('全部内容先检查再写：任何坏JSON、不全清单、非法文件名均不能留下假完成', () => {
    const dir = temp(), plan = planOutputs(dir, 'sample', 'FIXTURE', '1.0.0');
    const bad = artifacts(plan.names); bad[0]!.content = '{not JSON';
    expect(() => writePlannedOutputs(plan, bad)).toThrow(); expect(readdirSync(dir)).toEqual([]);
    expect(() => writePlannedOutputs(plan, artifacts(plan.names).slice(1))).toThrow('预检清单'); expect(readdirSync(dir)).toEqual([]);
    expect(() => writeReportOutputs(dir, [{ name: '../escape.md', content: 'TEST_FIXTURE_ONLY' }])).toThrow('不安全');
    expect(() => writeReportOutputs(dir, [{ name: 'sim_sample_FIXTURE_1.0.0.json', content: '{}' }])).toThrow('只允许');
  });
  it('wx成功后写入失败，清理全部本次产物，不留下JSON假完成', () => {
    const dir = temp(), plan = planOutputs(dir, 'sample', 'FIXTURE', '1.0.0');
    const realWrite = fs.writeFileSync; let calls = 0;
    vi.spyOn(fs, 'writeFileSync').mockImplementation((...args: Parameters<typeof fs.writeFileSync>) => {
      realWrite(...args); if (++calls === 3) throw new Error('TEST_FIXTURE_ONLY simulated disk error');
    });
    expect(() => writePlannedOutputs(plan, artifacts(plan.names))).toThrow('simulated disk error');
    expect(readdirSync(dir)).toEqual([]);
  });
  it('归档途中写入失败，旧原件逐字节恢复，部分备份不冒充有效归档', () => {
    const dir = temp(), first = planOutputs(dir, 'sample', 'FIXTURE', '1.0.0');
    writePlannedOutputs(first, artifacts(first.names));
    const old = Object.fromEntries(readdirSync(dir).map(name => [name, readFileSync(join(dir, name), 'utf8')]));
    const replacement = planOutputs(dir, 'sample', 'FIXTURE', '1.0.0', true);
    const realWrite = fs.writeFileSync; let calls = 0;
    vi.spyOn(fs, 'writeFileSync').mockImplementation((...args: Parameters<typeof fs.writeFileSync>) => {
      realWrite(...args); if (++calls === 2) throw new Error('TEST_FIXTURE_ONLY archive disk error');
    });
    expect(() => writePlannedOutputs(replacement, artifacts(replacement.names, 2))).toThrow('archive disk error');
    expect(Object.fromEntries(readdirSync(dir).map(name => [name, readFileSync(join(dir, name), 'utf8')]))).toEqual(old);
  });
  it('预检后目录变化则整体拒绝，已有文件不动；报告也只wx新建', () => {
    const dir = temp(), plan = planOutputs(dir, 'sample', 'FIXTURE', '1.0.0');
    writeFileSync(join(dir, plan.names[1]!), 'TEST_FIXTURE_ONLY concurrent output');
    expect(() => writePlannedOutputs(plan, artifacts(plan.names))).toThrow('预检后发生变化');
    expect(readdirSync(dir)).toEqual([plan.names[1]]);
    const output = [{ name: 'report_FIXTURE.md', content: 'TEST_FIXTURE_ONLY report' }, { name: 'sim_merged_FIXTURE_1.0.0.csv', content: 'mode,strategy\r\n' }];
    writeReportOutputs(dir, output);
    expect(() => writeReportOutputs(dir, output)).toThrow('拒绝覆盖');
  });
  it.each(['../escape', '..', 'a/b', 'a\\b', 'C:escape', '.', 'a..b', '空格', 'a b', '-x', 'CON', 'NUL', 'a'.repeat(65)])('label严格安全token，拒绝 %s', label => {
    expect(() => safeToken(label)).toThrow();
    expect(() => planOutputs(temp(), 'sample', label, '1.0.0')).toThrow();
  });
  it('sourceHashes只用工程相对路径，版本安全校验，canonical对象递归排序数组保序', () => {
    expect(safeToken('final_r01-OK')).toBe('final_r01-OK'); expect(safeRulesVersion('1.0.0')).toBe('1.0.0');
    for (const value of ['../x', 'a/../b', 'D:/private/file.ts', '/absolute.ts', 'src\\domain.ts']) expect(() => sourcePath(value)).toThrow();
    expect(sourcePath('src/domain/types.ts')).toBe('src/domain/types.ts');
    expect(() => safeRulesVersion('../1')).toThrow();
    expect(canonicalJson({ z: [3, { y: 1, a: 2 }], a: { d: 4, b: 3 } })).toBe('{"a":{"b":3,"d":4},"z":[3,{"a":2,"y":1}]}');
    expect(sha256(canonicalJson({ b: 1, a: 2 }))).toBe(sha256(canonicalJson({ a: 2, b: 1 })));
    expect(sha256(canonicalJson([1, 2]))).not.toBe(sha256(canonicalJson([2, 1])));
    for (const bad of [NaN, Infinity, undefined, { x: undefined }, new Date(), [1, , 2]]) expect(() => canonicalJson(bad)).toThrow();
  });
  it('导入simulate不执行CLI；参数失败不触碰输出，尤其holdout不能--allow-overwrite', async () => {
    await expect(main(['--label', '../escape'])).rejects.toThrow('安全 token');
    await expect(main(['--mode', 'holdout', '--allow-overwrite'])).rejects.toThrow('不接受');
    await expect(main(['--mode', 'holdout', '--seeds', '1-2'])).rejects.toThrow('不可覆盖');
    await expect(main(['--mode', 'sample', '--seeds', '20201-20202'])).rejects.toThrow('不得触及保留集');
    await expect(main(['--unknown'])).rejects.toThrow('未知参数');
  });
});
