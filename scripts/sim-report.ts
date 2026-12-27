import type { EngineConfig } from '../src/domain';
import type { StrategyId } from '../src/sim/strategies';
import { canonicalJson, safeRulesVersion, safeToken, sha256, sourcePath } from './sim-io';
import type { SeedsMode, Supersedes } from './sim-io';
import { CARD_ORDER, CHARGE_TURNS, summarizeGames, targetChecks, validatePairing } from './sim-stats';
import type { GameRecord, SimulationChecks, SimulationTarget, StrategySummary } from './sim-stats';

export const SIMULATION_SCHEMA_VERSION = '1.0.0';
export interface SimulationMeta {
  generatedAt: string; label: string; command: string; rulesVersion: string; baselineConfigSha: string;
  balanceTag: string; effectiveConfigSha: string; effectiveConfig: EngineConfig; defaultSeed: number;
  seedsMode: SeedsMode; seeds: number[]; seedsOverridden: boolean; strategies: StrategyId[]; strategySpecVersion: '1.0';
  nodeVersion: string; npmVersion: string; sourceHashes: Record<string, string>; gamesPlayed: number;
  target: SimulationTarget; tuningHistory: unknown[]; replayFile: string; replaySha256: string;
  supersedes?: Supersedes;
}
export interface SimulationDocument {
  schemaVersion: typeof SIMULATION_SCHEMA_VERSION; meta: SimulationMeta; games: GameRecord[];
  summaryByStrategy: Partial<Record<StrategyId, StrategySummary>>; checks: SimulationChecks;
}
export function buildDocument(meta: SimulationMeta, games: GameRecord[]): SimulationDocument {
  validatePairing(games, meta.seeds, meta.strategies);
  const summaryByStrategy = summarizeGames(games, meta.strategies);
  const document: SimulationDocument = { schemaVersion: SIMULATION_SCHEMA_VERSION, meta, games, summaryByStrategy,
    checks: { paired: true, complete: true, ...targetChecks(summaryByStrategy, meta.target) } };
  validateDocument(document);
  return document;
}
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
/** 报告输入必须可独立复算，不能盲信落盘 summary/checks；此函数不读引擎、不运行对局。 */
export function validateDocument(doc: SimulationDocument): void {
  canonicalJson(doc);
  assert(doc.schemaVersion === SIMULATION_SCHEMA_VERSION, '模拟 schemaVersion 不支持');
  const m = doc.meta;
  safeToken(m.label); safeRulesVersion(m.rulesVersion);
  assert(m.seedsMode === 'sample' || m.seedsMode === 'holdout', '未知 seedsMode');
  assert(typeof m.generatedAt === 'string' && !Number.isNaN(Date.parse(m.generatedAt)) && new Date(m.generatedAt).toISOString() === m.generatedAt, 'generatedAt 必须是真实格式的 ISO 时间');
  assert(Array.isArray(m.strategies) && m.strategies.length > 0 && m.strategies.every(id => ['balanced', 'aggressive', 'survival'].includes(id)), '未知策略集合');
  assert(m.strategySpecVersion === '1.0', '策略协议版本不支持');
  assert(typeof m.balanceTag === 'string' && m.balanceTag.length > 0, '缺少 balanceTag');
  assert(m.effectiveConfig?.rulesVersion === m.rulesVersion, '有效配置 rulesVersion 与 meta 不符');
  assert(m.effectiveConfigSha === sha256(canonicalJson(m.effectiveConfig)), '有效配置指纹不匹配');
  assert(/^[a-f0-9]{64}$/.test(m.baselineConfigSha), '基线配置指纹无效');
  assert(Number.isSafeInteger(m.defaultSeed) && m.defaultSeed >= 0 && m.defaultSeed <= 0xffffffff, 'defaultSeed 非 uint32');
  assert(Array.isArray(m.seeds) && m.seeds.every(seed => Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff), 'seeds 非 uint32 数组');
  assert(typeof m.seedsOverridden === 'boolean' && typeof m.command === 'string', '缺少种子来源或命令');
  assert(typeof m.nodeVersion === 'string' && typeof m.npmVersion === 'string', '缺少运行环境');
  assert(Array.isArray(m.tuningHistory), '缺少 tuningHistory');
  assert(m.target?.primaryStrategy === 'balanced' && canonicalJson(m.target.winRate) === '[0.5,0.7]' && canonicalJson(m.target.avgTurns) === '[6,8]', '主评估目标不得改变');
  assert(m.target.primaryStrategy in doc.summaryByStrategy || !m.strategies.includes('balanced'), '缺少主策略汇总');
  assert(Object.keys(m.sourceHashes).length > 0, '缺少源文件指纹');
  for (const [path, hash] of Object.entries(m.sourceHashes)) { sourcePath(path); assert(/^[a-f0-9]{64}$/.test(hash), '源文件指纹无效'); }
  for (const path of ['src/data/baseline.ts', 'src/data/tuning.ts', 'src/domain/types.ts', 'src/sim/strategies.ts', 'scripts/simulate.ts']) assert(path in m.sourceHashes, `缺少源文件身份：${path}`);
  assert(m.replayFile === `replay_${m.seedsMode}_${m.label}.json` && /^[a-f0-9]{64}$/.test(m.replaySha256), '缺少对应重放身份');
  assert(m.gamesPlayed === doc.games.length, 'gamesPlayed 与逐局数量不符');
  validatePairing(doc.games, m.seeds, m.strategies);
  const recalculated = summarizeGames(doc.games, m.strategies);
  assert(canonicalJson(doc.summaryByStrategy) === canonicalJson(recalculated), 'summaryByStrategy 与逐局独立复算不符');
  assert(canonicalJson(doc.checks) === canonicalJson({ paired: true, complete: true, ...targetChecks(recalculated, m.target) }), 'checks 与逐局独立复算不符');
}
/** sourceHashes 也属于规则身份。报告可离线读旧结果，但不允许把新旧源文件结果拼在一起。 */
export function assertSameIdentity(a: SimulationDocument, b: SimulationDocument): void {
  const keys = ['rulesVersion', 'baselineConfigSha', 'balanceTag', 'effectiveConfigSha', 'strategySpecVersion', 'defaultSeed'] as const;
  for (const key of keys) assert(a.meta[key] === b.meta[key], `禁止混拼不同 ${key} 的结果`);
  assert(a.schemaVersion === b.schemaVersion, '禁止混拼不同 schemaVersion 的结果');
  assert(canonicalJson(a.meta.sourceHashes) === canonicalJson(b.meta.sourceHashes), '禁止混拼不同 sourceHashes（源版本）的结果');
  assert(canonicalJson(a.meta.effectiveConfig) === canonicalJson(b.meta.effectiveConfig), '禁止混拼不同生效配置的结果');
  assert(canonicalJson(a.meta.strategies) === canonicalJson(b.meta.strategies), '禁止混拼不同策略集合/顺序');
  assert(canonicalJson(a.meta.target) === canonicalJson(b.meta.target), '禁止混拼不同目标');
  assert(canonicalJson(a.meta.tuningHistory) === canonicalJson(b.meta.tuningHistory), '禁止混拼不同调参记录');
  assert(a.meta.label === b.meta.label, '禁止混拼不同 label');
}
export function validateReportPair(sample: SimulationDocument, holdout?: SimulationDocument): void {
  validateDocument(sample); assert(sample.meta.seedsMode === 'sample', '--report 输入必须是 sample JSON');
  if (holdout) {
    validateDocument(holdout); assert(holdout.meta.seedsMode === 'holdout', '对照文件必须为 holdout'); assertSameIdentity(sample, holdout);
    assert(!sample.meta.seeds.some(seed => holdout.meta.seeds.includes(seed)), 'sample/holdout 种子不可重叠');
  }
}
const text = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value)).replaceAll('|', '\\|').replaceAll('\n', '<br>');
const number = (v: number | null | undefined) => v == null ? 'N/A' : Number.isInteger(v) ? String(v) : v.toFixed(4);
const percent = (v: number | null | undefined) => v == null ? 'N/A' : `${(v * 100).toFixed(2)}%`;
function gap(value: number | null | undefined, min: number, max: number, percentage = false): string {
  if (value == null) return 'N/A（无样本）';
  const fmt = percentage ? percent : number;
  if (value < min) return `低于下限 ${fmt(min - value)}`;
  if (value > max) return `高于上限 ${fmt(value - max)}`;
  return `区间内，距下限 ${fmt(value - min)}、距上限 ${fmt(max - value)}`;
}
function oneMode(doc: SimulationDocument): string[] {
  const { meta: m, summaryByStrategy: summaries } = doc;
  const lines = [`## ${m.seedsMode}（独立统计，不与另一种子集混算）`, '', '| 策略 | 局数 | 胜率 | 平均回合 | 胜 | 全灭 | 超时 | 平均剩余HP | 平均对Boss伤害 | 平均承受HP损失 | 平均出牌数 |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'];
  for (const strategy of m.strategies) {
    const s = summaries[strategy]!;
    lines.push(`| ${strategy} | ${s.games} | ${percent(s.winRate)} | ${number(s.avgTurns)} | ${s.wins} | ${s.resultCounts.DEFEAT_WIPE} | ${s.resultCounts.DEFEAT_TIMEOUT} | ${number(s.avgRemainingHp)} | ${number(s.avgDamageDealtToBoss)} | ${number(s.avgDamageTakenHp)} | ${number(s.avgCardsPlayed)} |`);
  }
  const b = summaries.balanced;
  lines.push('', '### balanced 目标检查', '', `- 胜率 ${percent(b?.winRate)}；目标 50%–70%；通过=${doc.checks.balancedWinRateInRange}；${gap(b?.winRate, 0.5, 0.7, true)}。`,
    `- 平均回合 ${number(b?.avgTurns)}；目标 6–8；通过=${doc.checks.balancedAvgTurnsInRange}；${gap(b?.avgTurns, 6, 8)}。`, `- 两项同时通过=${doc.checks.targetMet}；配对完整=${doc.checks.paired}。`);
  for (const strategy of m.strategies) {
    const s = summaries[strategy]!;
    lines.push('', `### ${strategy} 统计口径与分布`, '',
      `胜局平均回合=${number(s.avgTurnsWin)}；败局平均回合=${number(s.avgTurnsLose)}。死因：全灭=${s.resultCounts.DEFEAT_WIPE}，超时=${s.resultCounts.DEFEAT_TIMEOUT}（胜局不计死因）。`,
      `原始受击=${number(s.avgDamageTakenRaw)}，HP损失=${number(s.avgDamageTakenHp)}，盾吸收=${number(s.avgShieldAbsorbed)}；三者不相加当作同一指标。`,
      `燃烧实际伤害=${number(s.avgBurnDamageDealt)}（已包含于总对Boss伤害）；过量伤害=${number(s.avgOverkillToBoss)}。治疗实际=${number(s.avgHealingDone)}，治疗溢出=${number(s.avgHealingOverflow)}，盾溢出=${number(s.avgShieldOverflow)}，爆牌=${number(s.avgOverflowCount)}，重洗=${number(s.avgReshuffleCount)}。`,
      '', '| 牌型 | 成功次数 | 全部出牌占比 |', '|---|---:|---:|',
      ...CARD_ORDER.map(id => `| ${id} | ${s.playedByName[id]} | ${percent(s.avgCardsPlayed ? s.playedByName[id] / (s.avgCardsPlayed * s.games) : null)} |`), '',
      `伤害/护盾/治疗牌占比：${percent(s.rolePlayedShare.damage)} / ${percent(s.rolePlayedShare.shield)} / ${percent(s.rolePlayedShare.heal)}。`,
      `Top 3：${s.topCards.map(c => `${c.cardType} ×${c.count}（${percent(c.share)}）`).join('；')}。`, '',
      '| 结束回合 | 全部 | 胜 | 败 |', '|---|---:|---:|---:|',
      ...Array.from({ length: 10 }, (_, i) => { const t = String(i + 1); return `| ${t} | ${s.turnHistogram[t]} | ${s.winTurnHistogram[t]} | ${s.lossTurnHistogram[t]} |`; }), '',
      '| 蓄力回合 | 出牌次数 | 结束次数 | 各牌型 |', '|---|---:|---:|---|',
      ...CHARGE_TURNS.map(t => { const c = s.chargeTurnActionCounts[`T${t}`]; return `| T${t} | ${c.play} | ${c.end} | ${text(c.byCard)} |`; }));
  }
  for (const strategy of m.strategies) {
    lines.push('', `### ${strategy} 逐局记录`, '', '| seed | 结果 | 回合 | 橘HP | 黑HP | 白HP | BossHP | 出牌数 | 最先3张 | 最后3张 |', '|---:|---|---:|---:|---:|---:|---:|---:|---|---|',
      ...doc.games.filter(g => g.strategy === strategy).map(g => `| ${g.seed} | ${g.result} | ${g.endedOnTurn} | ${g.catHp.orange} | ${g.catHp.black} | ${g.catHp.white} | ${g.bossHp} | ${g.cardsPlayed} | ${g.first3Cards.join(' → ')} | ${g.last3Cards.join(' → ')} |`));
  }
  return lines;
}
export function renderReport(sampleOrMode: SimulationDocument, holdout?: SimulationDocument, reportCommand?: string): string {
  validateDocument(sampleOrMode);
  if (holdout) validateReportPair(sampleOrMode, holdout);
  const m = sampleOrMode.meta;
  const lines = ['# 同源策略模拟记录', '', '## 元信息', '',
    `- 规则版本：${m.rulesVersion}；schema：${sampleOrMode.schemaVersion}；策略协议：${m.strategySpecVersion}。`,
    `- 基线 SHA-256：${m.baselineConfigSha}。`, `- balanceTag：${text(m.balanceTag)}；生效配置 SHA-256：${m.effectiveConfigSha}。`,
    `- label：${m.label}；默认 seed：${m.defaultSeed}；Node：${text(m.nodeVersion)}；npm：${text(m.npmVersion)}。`,
    ...[sampleOrMode, ...(holdout ? [holdout] : [])].flatMap(d => [`- ${d.meta.seedsMode} generatedAt：${d.meta.generatedAt}；局数：${d.games.length}；种子：${d.meta.seeds.join(', ')}；自定义种子=${d.meta.seedsOverridden}。`, `- ${d.meta.seedsMode} 命令：\`${text(d.meta.command)}\`。`, `- ${d.meta.seedsMode} 重放：${d.meta.replayFile}（SHA-256 ${d.meta.replaySha256}）。`]),
    ...(reportCommand ? [`- 汇总命令：\`${text(reportCommand)}\`。`] : []), '', '### 源文件 SHA-256（工程相对路径）', '', '| 路径 | SHA-256 |', '|---|---|',
    ...Object.entries(m.sourceHashes).map(([p, h]) => `| ${p} | ${h} |`), '', ...oneMode(sampleOrMode), '', '## 调参记录'];
  if (!m.tuningHistory.length) lines.push('', '零调参（meta.tuningHistory=[]）。');
  else {
    lines.push('', '| 轮次/label | 唯一改动 | 假设 | 预期 | balanced改动前后 | 其他策略变化 | 决定 | 剩余风险 | 配置指纹 |', '|---|---|---|---|---|---|---|---|---|');
    for (const item of m.tuningHistory) {
      const h = item as Record<string, unknown>;
      lines.push(`| ${text(h.round ?? '')}/${text(h.label ?? '')} | ${text(h.change ?? '')} | ${text(h.hypothesis ?? '')} | ${text(h.expected ?? '')} | ${text(h.sampleResult ?? '')} | ${text(h.otherStrategies ?? '')} | ${text(h.decision ?? '')} | ${text(h.remainingRisk ?? '')} | ${text(h.effectiveConfigSha ?? '')} |`);
    }
  }
  lines.push('', '调参记录来自对应 JSON 的 meta.tuningHistory；本报告不改写 tuning_log.md，不将未单独核对的日志声明为已核对。', '', '## holdout 对照');
  if (holdout) lines.push('', '冻结后保留集单独列出；不合并胜率、均值，不依据保留集调参。', '', ...oneMode(holdout));
  else lines.push('', m.seedsMode === 'holdout' ? '本文件为 holdout 单套种子报告；应由 --report 从对应 sample JSON 汇总并列对照。' : '未提供 holdout 记录；未运行不等于验证通过。');
  lines.push('', '## 局限与未验证', '', `- 记录只反映声明的确定性策略及每策略 ${m.seeds.length} 个种子；有限样本存在抽样波动，不外推真人胜率。`,
    '- HP 统计不含盾；燃烧实际扣血包含于对 Boss 总伤害，过量单列；全灭/超时分别计数。',
    '- 未由本模拟验证真机、浏览器交互、体验、性能或部署。',
    '- 所有逐局、事件与统计来自引擎；此报告不构成人工试玩或最终验收。', '');
  return lines.join('\n');
}
