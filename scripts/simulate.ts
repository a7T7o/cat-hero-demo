import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIG_SHA256, DEFAULT_SEED, TURN_LIMIT, createCardInstances, createInitialState, endTurn, getCardDef, playCard } from '../src/domain';
import { BASELINE_CONFIG } from '../src/data/baseline';
import type { Command, EngineConfig, GameEvent, GameState } from '../src/domain';
import { BALANCE_TAG, EFFECTIVE_CONFIG, TUNING_HISTORY } from '../src/data/tuning';
import { CAT_ORDER, TARGET, recordFromGame, validatePairing } from './sim-stats';
import type { GameRecord, GameReplay, ReplayStep } from './sim-stats';
import { canonicalJson, collectSourceHashes, planOutputs, relativeDisplay, safeRulesVersion, safeToken, sha256, writePlannedOutputs, writeReportOutputs } from './sim-io';
import type { Artifact, SeedsMode } from './sim-io';
import { STRATEGIES, STRATEGY_SPEC_VERSION, chooseAction } from '../src/sim/strategies';
import type { StrategyId } from '../src/sim/strategies';
import { buildDocument, renderReport, validateDocument, validateReportPair } from './sim-report';
import type { SimulationDocument, SimulationMeta } from './sim-report';
import { gamesCsv, mergedCsv } from './sim-stats';

interface CliOptions {
  mode: SeedsMode; strategies: StrategyId[]; seeds: number[]; seedsOverridden: boolean;
  label: string; allowOverwrite: boolean; reason: string; reportPath?: string; replayPath?: string;
}
const root = resolve(import.meta.dirname, '..');
const outputDirectory = resolve(root, 'evidence/simulation');
function fail(message: string): never { throw new Error(message); }
function parsedRange(value: string): number[] {
  const m = /^(0|[1-9]\d*)-(0|[1-9]\d*)$/.exec(value);
  if (!m) return fail('--seeds 必须是 start-end 十进制闭区间');
  const start = Number(m[1]), end = Number(m[2]);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end > 0xffffffff || end < start || end - start > 999) return fail('--seeds 超出安全范围（uint32，最多 1000 个）');
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}
function npmVersion(): string {
  const fromEnvironment = process.env.npm_config_user_agent?.match(/(?:^|\s)npm\/([^\s]+)/)?.[1];
  if (fromEnvironment) return fromEnvironment;
  const npmCli = process.env.npm_execpath;
  const result = npmCli?.endsWith('.js')
    ? spawnSync(process.execPath, [npmCli, '--version'], { cwd: root, encoding: 'utf8', timeout: 10_000, windowsHide: true })
    : spawnSync('npm', ['--version'], { cwd: root, encoding: 'utf8', timeout: 10_000, windowsHide: true });
  return result.status === 0 ? result.stdout.trim() || 'unknown' : 'unknown';
}
function parseArgs(args: string[]): CliOptions {
  let mode: SeedsMode = 'sample', strategies: StrategyId[] = [...STRATEGIES], seeds: number[] | undefined;
  let label = 'base', allowOverwrite = false, reason = '显式 --allow-overwrite：同 label 重跑 sample；旧 JSON/CSV/报告/重放已归档，保留为 superseded 证据。';
  let reportPath: string | undefined, replayPath: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const next = (option: string): string => { const v = args[++i]; if (!v || v.startsWith('--')) fail(`${option} 缺少参数`); return v; };
    if (arg === '--mode') { const v = next(arg); if (v !== 'sample' && v !== 'holdout') fail('--mode 只能是 sample 或 holdout'); mode = v; }
    else if (arg === '--strategies') {
      const v = next(arg).split(',');
      if (!v.length || v.some(x => !(STRATEGIES as readonly string[]).includes(x)) || new Set(v).size !== v.length) fail('--strategies 必须是不重复的 balanced,aggressive,survival 子集');
      strategies = v as StrategyId[];
    } else if (arg === '--seeds') seeds = parsedRange(next(arg));
    else if (arg === '--label') label = safeToken(next(arg));
    else if (arg === '--allow-overwrite') allowOverwrite = true;
    else if (arg === '--reason') { reason = next(arg); if (!reason.trim()) fail('--reason 不可为空'); }
    else if (arg === '--report') {
      const candidate = args[i + 1];
      if (candidate && !candidate.startsWith('--')) reportPath = args[++i];
      else reportPath = '';
    } else if (arg === '--replay') replayPath = next(arg);
    else if (arg === '--help' || arg === '-h') return fail('用法：--mode sample|holdout --strategies id,id --seeds start-end --label TOKEN [--allow-overwrite --reason TEXT]；只读汇总：--report [sampleJson]；重放：--replay replayJson');
    else fail(`未知参数：${arg}`);
  }
  if (reportPath !== undefined && replayPath) fail('--report 与 --replay 不能并用');
  if (reportPath !== undefined && allowOverwrite) fail('--report 只读且不接受 --allow-overwrite');
  if (replayPath && allowOverwrite) fail('--replay 不接受 --allow-overwrite');
  if (mode === 'holdout' && allowOverwrite) fail('holdout 不接受 --allow-overwrite');
  if (seeds && mode === 'holdout') fail('--seeds 不可覆盖 holdout；保留集只能使用基线冻结种子');
  if (mode === 'sample' && seeds?.some(seed => (BASELINE_CONFIG.simulation.holdoutSeeds as readonly number[]).includes(seed))) fail('sample 自定义种子不得触及保留集');
  return { mode, strategies, seeds: seeds ?? [...(mode === 'sample' ? BASELINE_CONFIG.simulation.sampleSeeds : BASELINE_CONFIG.simulation.holdoutSeeds)],
    seedsOverridden: seeds !== undefined, label, allowOverwrite, reason, ...(reportPath !== undefined ? { reportPath } : {}), ...(replayPath ? { replayPath } : {}) };
}
function stateInvariant(state: GameState, config: EngineConfig): void {
  function assert(ok: unknown, message: string): asserts ok { if (!ok) throw new Error(message); }
  assert(Number.isInteger(state.turn) && state.turn >= 1 && state.turn <= TURN_LIMIT, 'turn 越界');
  assert(Number.isSafeInteger(state.energy) && state.energy >= 0, 'energy 非非负整数');
  assert(Number.isSafeInteger(state.boss.hp) && state.boss.hp >= 0 && state.boss.hp <= state.boss.maxHp, 'Boss HP 越界');
  assert(Number.isInteger(state.boss.burningTicks) && state.boss.burningTicks >= 0 && state.boss.burningTicks <= config.burn.ticksPerApplication, '燃烧层数越界');
  for (const id of CAT_ORDER) {
    const cat = state.cats[id], maxHp = config.cats.find(c => c.id === id)!.maxHp;
    assert(Number.isSafeInteger(cat.hp) && cat.hp >= 0 && cat.hp <= maxHp, `${id} HP 越界`);
    assert(cat.alive === (cat.hp > 0), `${id} alive 与 HP 不一致`);
    assert(Number.isSafeInteger(cat.shield) && cat.shield >= 0 && cat.shield <= config.shield.perCatCap, `${id} 盾越界`);
  }
  const actual = [...state.deck, ...state.hand, ...state.discard, ...(state.resolving ? [state.resolving] : [])].sort();
  const expected = createCardInstances(config).sort();
  assert(canonicalJson(actual) === canonicalJson(expected), '牌实体守恒失败');
  for (const event of state.log) for (const [key, value] of Object.entries(event)) {
    if (typeof value === 'number') assert(Number.isFinite(value), `事件 ${event.type}.${key} 不是有限数字`);
  }
}
function assertEventsShape(events: GameEvent[]): void {
  for (const event of events) {
    if (!event || typeof event.type !== 'string' || !Number.isSafeInteger(event.seq) || !Number.isSafeInteger(event.generation)) fail('命令返回非法事件');
    canonicalJson(event);
  }
}
function commandTag(command: Command): string { return command.type === 'PLAY_CARD' ? `${command.type} ${command.cardId}${command.targetCatId ? ` -> ${command.targetCatId}` : ''}` : command.type; }
/** 纯内存单局入口，供非正式种子的定向集成测试；不读写证据文件。 */
export function simulateGame(seed: number, strategy: StrategyId, config: EngineConfig, expectedReplay?: GameReplay & { expectedGame?: GameRecord }): { game: GameRecord; replay: GameReplay } {
  let state = createInitialState(seed, 1, config);
  stateInvariant(state, config);
  const initialEvents = state.log.map(e => structuredClone(e));
  if (expectedReplay && canonicalJson(initialEvents) !== canonicalJson(expectedReplay.initialEvents)) fail(`重放 seed=${seed} 初始事件不一致`);
  const steps: ReplayStep[] = [];
  for (let actionCount = 0; state.result === null; actionCount++) {
    if (actionCount >= 200) fail(`策略死循环：${strategy} seed=${seed} 超过 200 个动作`);
    const turn = state.turn;
    const command: Command = expectedReplay ? expectedReplay.steps[actionCount]?.cmd! : chooseAction(state, strategy, config);
    if (!command) fail(`重放缺少命令：${strategy} seed=${seed} action=${actionCount}`);
    if (command.type === 'PLAY_CARD') {
      const legal = state.phase === 'PLAYER_ACTION' && state.energy >= 0 && state.hand.includes(command.cardId)
        && getCardDef(command.cardId, config) !== undefined;
      if (!legal) fail(`策略產出非法牌命令：${strategy} seed=${seed} ${commandTag(command)}`);
    } else if (command.type !== 'END_TURN') fail('策略返回未知命令');
    let result;
    if (command.type === 'END_TURN') result = endTurn(state, config);
    else result = playCard(state, command, config);
    if (!result.ok) fail(`引擎拒绝策略命令：${strategy} seed=${seed} turn=${turn} ${commandTag(command)}：${result.error.code}`);
    assertEventsShape(result.events);
    const step = { turn, cmd: structuredClone(command), events: structuredClone(result.events) };
    if (expectedReplay && canonicalJson(step) !== canonicalJson(expectedReplay.steps[actionCount])) fail(`重放事件不一致：${strategy} seed=${seed} action=${actionCount}`);
    steps.push(step); state = result.state; stateInvariant(state, config);
  }
  if (expectedReplay && expectedReplay.steps.length !== steps.length) fail(`重放命令数与终局不一致：${strategy} seed=${seed}`);
  const replay: GameReplay = { strategy, seed, initialEvents, steps };
  const game = recordFromGame(state, replay);
  if (expectedReplay?.expectedGame && canonicalJson(game) !== canonicalJson(expectedReplay.expectedGame)) fail(`重放逐局记录不一致：${strategy} seed=${seed}`);
  return { game, replay };
}
interface ReplayDocument {
  schemaVersion: '1.0.0'; generatedAt: string; mode: SeedsMode; label: string; rulesVersion: string;
  balanceTag: string; baselineConfigSha: string; effectiveConfigSha: string; effectiveConfig: EngineConfig;
  sourceHashes: Record<string, string>; strategies: StrategyId[]; seeds: number[]; games: (GameReplay & { expectedGame: GameRecord })[];
}
function buildReplay(games: (GameReplay & { expectedGame: GameRecord })[], generatedAt: string, options: CliOptions, sourceHashes: Record<string, string>): ReplayDocument {
  return { schemaVersion: '1.0.0', generatedAt, mode: options.mode, label: options.label,
    rulesVersion: EFFECTIVE_CONFIG.rulesVersion, balanceTag: BALANCE_TAG, baselineConfigSha: CONFIG_SHA256,
    effectiveConfigSha: sha256(canonicalJson(EFFECTIVE_CONFIG)), effectiveConfig: EFFECTIVE_CONFIG,
    sourceHashes, strategies: options.strategies, seeds: options.seeds, games };
}
function validateReplayDocument(value: unknown): ReplayDocument {
  const doc = value as ReplayDocument;
  if (!doc || doc.schemaVersion !== '1.0.0' || !Array.isArray(doc.games) || !Array.isArray(doc.seeds) || !Array.isArray(doc.strategies)) fail('重放文件 schema 不正确');
  if (doc.rulesVersion !== EFFECTIVE_CONFIG.rulesVersion || doc.effectiveConfigSha !== sha256(canonicalJson(EFFECTIVE_CONFIG)) || canonicalJson(doc.effectiveConfig) !== canonicalJson(EFFECTIVE_CONFIG)) fail('重放配置与当前 EFFECTIVE_CONFIG 不同，拒绝执行');
  if (doc.balanceTag !== BALANCE_TAG || doc.baselineConfigSha !== CONFIG_SHA256) fail('重放 balanceTag/baseline 身份不同');
  if (canonicalJson(doc.sourceHashes) !== canonicalJson(collectSourceHashes(root))) fail('重放源代码版本不同，拒绝复现');
  if (!['sample', 'holdout'].includes(doc.mode) || safeToken(doc.label) !== doc.label || safeRulesVersion(doc.rulesVersion) !== doc.rulesVersion) fail('重放身份无效');
  validatePairing(doc.games.map(g => g.expectedGame), doc.seeds, doc.strategies);
  for (const g of doc.games) if (g.strategy !== g.expectedGame.strategy || g.seed !== g.expectedGame.seed || !Array.isArray(g.steps) || g.steps.length > 200) fail('重放身份/动作数量错误');
  return doc;
}
async function runReplay(path: string): Promise<void> {
  const absolute = resolve(root, path);
  const within = relative(root, absolute);
  if (within.startsWith('..') || isAbsolute(within)) fail('重放文件必须在工程目录内');
  const doc = validateReplayDocument(JSON.parse(readFileSync(absolute, 'utf8')));
  if (doc.mode !== 'sample' || doc.seeds.some(seed => (BASELINE_CONFIG.simulation.holdoutSeeds as readonly number[]).includes(seed))) fail('保留集仅验证一次，--replay 只允许 sample 且不得触及保留集种子');
  for (const expected of doc.games) {
    const replay: GameReplay = { strategy: expected.strategy, seed: expected.seed, initialEvents: expected.initialEvents, steps: expected.steps };
    simulateGame(expected.seed, expected.strategy, EFFECTIVE_CONFIG, { ...replay, expectedGame: expected.expectedGame });
  }
  console.log(`重放核验通过：${doc.games.length} 局；mode=${doc.mode} label=${doc.label}；rules=${doc.rulesVersion}；config=${doc.effectiveConfigSha}`);
}
function fromJson(path: string): SimulationDocument {
  if (!existsSync(path)) fail(`找不到模拟 JSON：${path}`);
  const doc = JSON.parse(readFileSync(path, 'utf8')) as SimulationDocument;
  validateDocument(doc);
  const replayPath = resolve(dirname(path), doc.meta.replayFile);
  if (!existsSync(replayPath)) fail(`缺少对应重放文件：${doc.meta.replayFile}`);
  if (sha256(readFileSync(replayPath)) !== doc.meta.replaySha256) fail('重放文件 SHA-256 与模拟 JSON 不同');
  return doc;
}
async function reportOnly(reportPath: string, label: string): Promise<void> {
  const input = reportPath ? resolve(root, reportPath) : resolve(outputDirectory, `sim_sample_${label}_${safeRulesVersion(EFFECTIVE_CONFIG.rulesVersion)}.json`);
  const sample = fromJson(input);
  if (sample.meta.seedsMode !== 'sample') fail('--report 输入必须是 sample JSON');
  const derivedLabel = sample.meta.label, rules = safeRulesVersion(sample.meta.rulesVersion), dir = dirname(input);
  const holdoutName = `sim_holdout_${derivedLabel}_${rules}.json`;
  const sameLabelHoldouts = readdirSync(dir).filter(name => new RegExp(`^sim_holdout_${derivedLabel}_[A-Za-z0-9][A-Za-z0-9.-]{0,63}[.]json$`).test(name));
  if (sameLabelHoldouts.some(name => name !== holdoutName)) fail('同 label 存在不同 rulesVersion 的 holdout，禁止忽略或混拼');
  const holdoutPath = resolve(dir, holdoutName);
  const holdout = existsSync(holdoutPath) ? fromJson(holdoutPath) : undefined;
  validateReportPair(sample, holdout);
  const reportName = `report_${derivedLabel}.md`, mergedName = `sim_merged_${derivedLabel}_${rules}.csv`;
  const artifacts: Artifact[] = [{ name: reportName, content: renderReport(sample, holdout, `npm run sim -- --report ${relativeDisplay(root, input)}`) },
    { name: mergedName, content: mergedCsv([{ mode: 'sample', games: sample.games }, ...(holdout ? [{ mode: 'holdout' as const, games: holdout.games }] : [])]) }];
  writeReportOutputs(dir, artifacts);
  console.log(`只读汇总完成：${reportName}、${mergedName}；读取 ${sample.games.length + (holdout?.games.length ?? 0)} 局；未运行对局，未改 JSON。`);
}
async function runSimulation(options: CliOptions): Promise<void> {
  const rulesVersion = safeRulesVersion(EFFECTIVE_CONFIG.rulesVersion);
  const sourceHashes = collectSourceHashes(root);
  const outputPlan = planOutputs(outputDirectory, options.mode, options.label, rulesVersion, options.allowOverwrite, options.reason);
  if (options.mode === 'holdout') {
    if (!/^final(?:_r\d+)?$/.test(BALANCE_TAG)) fail('holdout 仅可在 balanceTag=final 或 final_rNN 冻结后运行');
    if (canonicalJson(options.strategies) !== canonicalJson(STRATEGIES)) fail('holdout 必须按默认顺序运行全部三策略');
    const samplePath = resolve(outputDirectory, `sim_sample_${options.label}_${rulesVersion}.json`);
    const frozenSample = fromJson(samplePath);
    if (frozenSample.meta.seedsMode !== 'sample' || frozenSample.meta.label !== options.label || frozenSample.meta.balanceTag !== BALANCE_TAG
      || frozenSample.meta.effectiveConfigSha !== sha256(canonicalJson(EFFECTIVE_CONFIG)) || canonicalJson(frozenSample.meta.sourceHashes) !== canonicalJson(sourceHashes)
      || canonicalJson(frozenSample.meta.strategies) !== canonicalJson(STRATEGIES) || canonicalJson(frozenSample.meta.seeds) !== canonicalJson(BASELINE_CONFIG.simulation.sampleSeeds)) fail('冻结 sample 身份/配置/source/种子不一致，禁止运行 holdout');
  }
  const command = `npm run sim -- --mode ${options.mode} --strategies ${options.strategies.join(',')}${options.seedsOverridden ? ` --seeds ${options.seeds[0]}-${options.seeds.at(-1)}` : ''} --label ${options.label}${options.allowOverwrite ? ` --allow-overwrite --reason ${JSON.stringify(options.reason)}` : ''}`;
  const generatedAt = new Date().toISOString();
  const results: GameRecord[] = [], replays: (GameReplay & { expectedGame: GameRecord })[] = [];
  for (const strategy of options.strategies) {
    for (const seed of options.seeds) {
      const { game, replay } = simulateGame(seed, strategy, EFFECTIVE_CONFIG);
      results.push(game); replays.push({ ...replay, expectedGame: game });
    }
  }
  validatePairing(results, options.seeds, options.strategies);
  const replayDoc = buildReplay(replays, generatedAt, options, sourceHashes);
  const replayContent = JSON.stringify(replayDoc, null, 2) + '\n';
  const replayName = `replay_${options.mode}_${options.label}.json`;
  const meta: SimulationMeta = { generatedAt, label: options.label, command, rulesVersion, baselineConfigSha: CONFIG_SHA256,
    balanceTag: BALANCE_TAG, effectiveConfigSha: sha256(canonicalJson(EFFECTIVE_CONFIG)), effectiveConfig: EFFECTIVE_CONFIG,
    defaultSeed: DEFAULT_SEED, seedsMode: options.mode, seeds: options.seeds, seedsOverridden: options.seedsOverridden,
    strategies: options.strategies, strategySpecVersion: STRATEGY_SPEC_VERSION as '1.0', nodeVersion: process.version, npmVersion: npmVersion(),
    sourceHashes, gamesPlayed: results.length, target: TARGET, tuningHistory: structuredClone([...TUNING_HISTORY]), replayFile: replayName,
    replaySha256: sha256(replayContent), ...(outputPlan.archive ? { supersedes: outputPlan.archive } : {}) };
  const doc = buildDocument(meta, results);
  const jsonName = `sim_${options.mode}_${options.label}_${rulesVersion}.json`;
  const csvName = `sim_${options.mode}_${options.label}_${rulesVersion}.csv`;
  const reportName = `report_${options.mode}_${options.label}.md`;
  const artifacts: Artifact[] = [
    { name: jsonName, content: JSON.stringify(doc, null, 2) + '\n' },
    { name: csvName, content: gamesCsv(results) },
    { name: reportName, content: renderReport(doc, undefined, command) },
    { name: replayName, content: replayContent },
  ];
  if (canonicalJson(sourceHashes) !== canonicalJson(collectSourceHashes(root))) fail('模拟过程中源文件发生改变，未写入任何结果；请在同一冻结源版本重跑');
  writePlannedOutputs(outputPlan, artifacts);
  const balanced = doc.summaryByStrategy.balanced;
  console.log(`模拟完成：${options.mode} ${options.label}；${results.length} 局；strategies=${options.strategies.join(',')}；rules=${rulesVersion}；effectiveConfigSha=${meta.effectiveConfigSha}`);
  if (balanced) console.log(`balanced：胜率=${balanced.winRate === null ? 'N/A' : `${(balanced.winRate * 100).toFixed(2)}%`}；平均回合=${balanced.avgTurns ?? 'N/A'}；targetMet=${doc.checks.targetMet}`);
  console.log(`输出：${outputPlan.names.join(', ')}`);
  if (outputPlan.archive) console.log(`supersedes：${outputPlan.archive.reason}；已归档 ${outputPlan.archive.files.length} 个旧文件。`);
}
export async function main(args = process.argv.slice(2)): Promise<void> {
  const options = parseArgs(args);
  if (options.replayPath) { await runReplay(options.replayPath); return; }
  if (options.reportPath !== undefined) { await reportOnly(options.reportPath, options.label); return; }
  await runSimulation(options);
}
const invoked = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (import.meta.url === invoked) {
  main().catch(error => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
}
